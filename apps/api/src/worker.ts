// Rola "worker": dispatcher outboxa (MySQL → BullMQ) + konsumenci zdarzeń
// modułów + joby okresowe (dojrzewanie punktów, publikacja zaległych ocen).
//
// Rejestr subskrypcji: każdy moduł wnosi swoje handlery przez publiczne API.
// Granica anty-MLM: ladder subskrybuje wyłącznie marketplace.*/community.*
// (test w subscriptions.test.ts).
import { Queue, Worker } from 'bullmq';

import { antifraudSubscriptions, createAntifraudService } from './modules/antifraud/index';
import { createIdentityService } from './modules/identity/index';
import { createLadderService, ladderSubscriptions } from './modules/ladder/index';
import { createSocialService, socialSubscriptions } from './modules/social/index';
import type { EventHandler } from './modules/ladder/index';
import { createOrdersService, createReviewsService } from './modules/marketplace/index';
import {
  createNotificationsService,
  notificationsSubscriptions,
} from './modules/notifications/index';
import { loadConfig } from './shared/config';
import { createPrisma } from './shared/db';
import { createWorkerHeartbeat, WORKER_LOOP_STALE_MS } from './shared/heartbeat';
import { createLogger } from './shared/logger';
import { createMailService } from './shared/mail';
import { REALTIME_CHANNEL } from './shared/realtime';
import { createBullConnectionOptions, createRedis } from './shared/redis';

const EVENTS_QUEUE = 'events';
const POLL_INTERVAL_MS = 1000;
const MAINTENANCE_INTERVAL_MS = 5 * 60_000;
// Digest: SPRAWDZENIE co 10 min, wysyłka raz na dobę po stałej godzinie,
// ze znacznikiem daty w bazie (worker_state). Poprzedni setInterval(24h)
// liczył od STARTU procesu — każdy deploy resetował licznik, więc przy
// codziennych wdrożeniach digest wychodził losowo albo wcale.
const DIGEST_CHECK_MS = 10 * 60_000;
const DIGEST_HOUR_UTC = 6; // 08:00 czasu polskiego latem, 07:00 zimą
const DIGEST_STATE_KEY = 'digest:lastSentDate';
// Przypomnienie o niepotwierdzonym adresie (PL5): raz na dobę, okno 48–72 h od
// rejestracji — każde konto trafia dokładnie raz, bez kolumny „przypomniano".
const VERIFY_REMINDER_STATE_KEY = 'verifyReminder:lastRunDate';
const VERIFY_REMINDER_FROM_H = 72;
const VERIFY_REMINDER_TO_H = 48;
const BATCH_SIZE = 50;

const config = loadConfig();
const logger = createLogger(config);
const prisma = createPrisma(config.DATABASE_URL);
const connection = createBullConnectionOptions(config.REDIS_URL);
// Publisher sygnałów realtime (ADR-007): po zapisie Notification budzi socket
// użytkownika przez kanał Redis; proces api relayuje do pokoju user:{id}.
const redisPub = createRedis(config.REDIS_URL);

// Composition root workera — te same serwisy co w API, bez warstwy HTTP.
const identity = createIdentityService(prisma);
const ladder = createLadderService(prisma);
const orders = createOrdersService({ prisma, identity, ladder });
const reviews = createReviewsService({ prisma, identity });
const antifraud = createAntifraudService({ prisma, ladder, marketplace: orders });
const social = createSocialService({ prisma, identity, ladder });
// Warstwa e-mail (D4) — własna skrzynka przez SMTP, alternatywnie Brevo,
// a bez żadnej z nich no-op (0 zł, ADR-009). Konfiguracja MUSI być identyczna
// jak w server.ts: worker wysyła własne maile (digest), więc rozjazd oznaczałby
// „działa przy rejestracji, milczy w tle" — najgorszy możliwy rodzaj usterki.
// PRZED notifications: serwis powiadomień dostaje transport w zależnościach
// (maile natychmiastowe, PL1), a `const` nie jest hoistowany.
const mail = createMailService(
  {
    mailEnabled: config.mailEnabled,
    smtpHost: config.SMTP_HOST,
    smtpPort: config.SMTP_PORT,
    smtpUser: config.SMTP_USER,
    smtpPass: config.SMTP_PASS,
    smtpSecure: config.SMTP_SECURE,
    mailFrom: config.MAIL_FROM,
    mailFromName: config.MAIL_FROM_NAME,
  },
  (event, data) => logger.info(data, event),
);

const notifications = createNotificationsService({
  prisma,
  identity,
  signal: async (userId) => {
    await redisPub.publish(REALTIME_CHANNEL, JSON.stringify({ userId, kind: 'notification' }));
  },
  // Maile natychmiastowe (PL1) — ten sam transport, odbiorcy i token wypisu
  // co digest. Bez SMTP `mail.enabled === false` i serwis nic nie wysyła.
  mailer: { mail, getRecipients: identity.getDigestRecipients, appBaseUrl: config.APP_BASE_URL },
  marketplace: orders,
});

// Rejestr subskrypcji: WIELU konsumentów na jeden typ zdarzenia (np.
// marketplace.review_published konsumują i ladder, i notifications). Każdy
// konsument jest idempotentny osobno (przy retry joba odpalają się wszyscy).
// GRANICA ANTY-MLM: subskrypcje ladder pozostają ograniczone do marketplace.*/
// community.* (test subscriptions.test.ts) — notifications nie zmienia tego.
function mergeSubscriptions(
  ...maps: Array<Record<string, EventHandler>>
): Record<string, EventHandler[]> {
  const merged: Record<string, EventHandler[]> = {};
  for (const map of maps) {
    for (const [type, handler] of Object.entries(map)) {
      (merged[type] ??= []).push(handler);
    }
  }
  return merged;
}

const handlers: Record<string, EventHandler[]> = mergeSubscriptions(
  ladderSubscriptions(ladder),
  antifraudSubscriptions(antifraud),
  notificationsSubscriptions(notifications),
  socialSubscriptions(social),
);

const eventsQueue = new Queue(EVENTS_QUEUE, { connection });

// Konsument: at-least-once + idempotencja (jobId = id zdarzenia outbox,
// a naliczenia punktów chroni unikat w ledgerze).
const eventsWorker = new Worker(
  EVENTS_QUEUE,
  async (job) => {
    const eventHandlers = handlers[job.name];
    if (!eventHandlers || eventHandlers.length === 0) {
      logger.debug({ type: job.name }, 'Zdarzenie bez konsumenta (na razie)');
      return;
    }
    // Wszyscy konsumenci danego typu (idempotentni) — sekwencyjnie, żeby błąd
    // jednego nie gubił kontekstu (retry joba powtórzy wszystkich bezpiecznie).
    for (const handler of eventHandlers) {
      await handler(job.data);
    }
    logger.info(
      { eventId: job.id, type: job.name, consumers: eventHandlers.length },
      'Zdarzenie przetworzone',
    );
  },
  { connection, concurrency: 5 },
);

eventsWorker.on('failed', (job, err) => {
  logger.error({ eventId: job?.id, type: job?.name, err }, 'Błąd przetwarzania zdarzenia');
});

let running = true;
// Czas ostatniego obrotu pętli dispatchera. Startowo „teraz", żeby pierwszy puls
// poszedł od razu, zanim pętla zdąży wykonać pierwszy obrót.
let lastLoopAt = Date.now();

// Puls (GO-LIVE-CHECKLIST §1) — warunkiem jest ŻYWA PĘTLA, nie żywy proces.
const heartbeat = createWorkerHeartbeat(
  redisPub,
  () => running && Date.now() - lastLoopAt < WORKER_LOOP_STALE_MS,
  (event, data) => logger.warn(data, event),
);

async function dispatchOutboxBatch(): Promise<number> {
  const events = await prisma.outboxEvent.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
  });

  for (const event of events) {
    // jobId = id zdarzenia ⇒ ponowna publikacja po awarii nie duplikuje joba.
    await eventsQueue.add(event.type, event.payload, {
      jobId: event.id,
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: false,
    });
    await prisma.outboxEvent.update({
      where: { id: event.id },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });
  }
  return events.length;
}

async function dispatcherLoop() {
  logger.info('Dispatcher outbox uruchomiony');
  while (running) {
    // Znacznik obrotu pętli — to JEGO świeżość jest warunkiem bicia pulsu
    // (patrz shared/heartbeat.ts). Ustawiany na początku obrotu, także na
    // ścieżce błędu niżej: pętla łapiąca wyjątki i śpiąca 5 s nadal pracuje.
    lastLoopAt = Date.now();
    try {
      const published = await dispatchOutboxBatch();
      // Pełny batch ⇒ są zaległości, nie czekamy.
      if (published < BATCH_SIZE) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
    } catch (err) {
      logger.error({ err }, 'Błąd dispatchera outbox');
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS * 5));
    }
  }
}

// Joby okresowe: pojedynczy worker (ADR-005), więc zwykły interwał wystarcza.
async function runMaintenance() {
  try {
    const matured = await ladder.maturePendingPoints();
    if (matured > 0) logger.info({ matured }, 'Punkty dojrzały (PENDING → CONFIRMED)');
  } catch (err) {
    logger.error({ err }, 'Błąd dojrzewania punktów');
  }
  try {
    const published = await reviews.publishDueReviews();
    if (published > 0) logger.info({ published }, 'Opublikowano zaległe oceny (po oknie)');
  } catch (err) {
    logger.error({ err }, 'Błąd publikacji zaległych ocen');
  }
}

const maintenanceTimer = setInterval(() => void runMaintenance(), MAINTENANCE_INTERVAL_MS);
void runMaintenance();

// Dzienny digest powiadomień (D4) — uruchamiany TYLKO gdy wysyłka włączona.
// Bez SMTP: zero timerów, zero wysyłki (0 zł).
async function digestDue(): Promise<boolean> {
  const now = new Date();
  if (now.getUTCHours() < DIGEST_HOUR_UTC) return false;
  const state = await prisma.workerState.findUnique({ where: { key: DIGEST_STATE_KEY } });
  return state?.value !== now.toISOString().slice(0, 10);
}

async function runDigest() {
  try {
    if (!(await digestDue())) return;
    // Znacznik PRZED wysyłką: przy awarii w połowie lepiej zgubić jeden digest
    // niż bombardować tych samych ludzi duplikatami co 10 minut do skutku.
    const today = new Date().toISOString().slice(0, 10);
    const poprzedni = await prisma.workerState.findUnique({ where: { key: DIGEST_STATE_KEY } });
    const znacznik = await prisma.workerState.upsert({
      where: { key: DIGEST_STATE_KEY },
      create: { key: DIGEST_STATE_KEY, value: today },
      update: { value: today },
    });
    const sent = await notifications.sendDailyDigests(
      mail,
      identity.getDigestRecipients,
      config.APP_BASE_URL,
      {
        // Po dłuższej przerwie workera nie wysyłamy zaległości starszych niż dwie doby — to już nie są nowości.
        od: new Date(Math.max(poprzedni?.updatedAt.getTime() ?? 0, Date.now() - 48 * 3_600_000)),
        do: znacznik.updatedAt,
      },
    );
    if (sent > 0) logger.info({ sent }, 'Wysłano dzienny digest powiadomień');
  } catch (err) {
    logger.error({ err }, 'Błąd wysyłki digestu');
  }
}
const digestTimer = mail.enabled ? setInterval(() => void runDigest(), DIGEST_CHECK_MS) : null;
if (mail.enabled) void runDigest();

// Przypomnienie o adresie (PL5) — ten sam rytm i znacznik dobowy co digest,
// żeby deploy nie wysyłał drugiego przypomnienia tym samym ludziom.
async function runVerifyReminder() {
  try {
    const now = new Date();
    if (now.getUTCHours() < DIGEST_HOUR_UTC) return;
    const today = now.toISOString().slice(0, 10);
    const state = await prisma.workerState.findUnique({
      where: { key: VERIFY_REMINDER_STATE_KEY },
    });
    if (state?.value === today) return;
    await prisma.workerState.upsert({
      where: { key: VERIFY_REMINDER_STATE_KEY },
      create: { key: VERIFY_REMINDER_STATE_KEY, value: today },
      update: { value: today },
    });
    const from = new Date(now.getTime() - VERIFY_REMINDER_FROM_H * 3_600_000);
    const to = new Date(now.getTime() - VERIFY_REMINDER_TO_H * 3_600_000);
    const users = await identity.listUnverifiedForReminder(from, to);
    for (const u of users) await identity.sendVerificationReminder(u.id, u.email);
    if (users.length > 0) logger.info({ sent: users.length }, 'Wysłano przypomnienia o adresie');
  } catch (err) {
    logger.error({ err }, 'Błąd przypomnień o adresie');
  }
}
const reminderTimer = mail.enabled
  ? setInterval(() => void runVerifyReminder(), DIGEST_CHECK_MS)
  : null;
if (mail.enabled) void runVerifyReminder();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    logger.info({ signal }, 'Zamykanie workera');
    running = false;
    heartbeat.stop();
    clearInterval(maintenanceTimer);
    if (reminderTimer) clearInterval(reminderTimer);
    if (digestTimer) clearInterval(digestTimer);
    await eventsWorker.close();
    await eventsQueue.close();
    redisPub.disconnect();
    await prisma.$disconnect();
    process.exit(0);
  });
}

await dispatcherLoop();
