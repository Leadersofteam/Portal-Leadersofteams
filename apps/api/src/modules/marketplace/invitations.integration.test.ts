// „Zlecenie trafia do Lidera” + „Zlecenie, które da się wycenić” (24.12) na realnym MySQL/Redis.
// Pilnuje obu stron granicy: powiadomienie dostaje WŁAŚCIWY Lider — i nikt poza nim.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildServer } from '../../server';
import type { AppContext } from '../../server';
import { loadConfig } from '../../shared/config';
import type { MailMessage, MailService } from '../../shared/mail';
import { createIdentityService } from '../identity/index';
import { createLadderService } from '../ladder/index';
import { createNotificationsService } from '../notifications/index';
import { createMarketplaceAccountData } from './account';
import { createOrdersService } from './orders.service';

const hasInfra = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);
const run = Date.now();

interface Osoba {
  cookie: string;
  userId: string;
  profileId: string;
  email: string;
}

describe.skipIf(!hasInfra)('zlecenie trafia do Lidera', () => {
  let ctx: AppContext;
  let branza = '';
  let innaBranza = '';
  let companyId = '';
  const emails: string[] = [];
  const o = {} as Record<
    'firma' | 'zaproszony' | 'zwykly' | 'wypisany' | 'innaBranza' | 'ukryty',
    Osoba
  >;

  type Metoda = 'GET' | 'POST' | 'PATCH';
  const wolaj = (kto: Osoba | null, method: Metoda, url: string, payload?: object) =>
    ctx.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: kto ? { cookie: kto.cookie } : {},
      ...(payload ? { payload } : {}),
    });

  async function osoba(klucz: string, industryId: string): Promise<Osoba> {
    const email = `zapr-${klucz}-${run}@example.com`;
    emails.push(email);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email, password: 'super-tajne-haslo-1', displayName: `Osoba ${klucz}` },
    });
    const raw = res.headers['set-cookie'];
    const cookie = String(Array.isArray(raw) ? raw[0] : raw).split(';')[0] ?? '';
    const kto = { cookie, userId: res.json().user.id as string, profileId: '', email };
    const profil = await wolaj(kto, 'POST', '/me/leader-profile', {
      industryId,
      headline: 'Prowadzę wdrożenia od A do Z',
    });
    expect(profil.statusCode).toBe(201);
    return { ...kto, profileId: profil.json().id };
  }

  const zlecenie = (extra: object = {}) => ({
    companyId,
    industryId: branza,
    title: `Uporządkowanie ofertowania ${run}`,
    description: 'Dwunastu handlowców, każdy robi ofertę inaczej. Chcemy jednego procesu.',
    budgetMin: 2000,
    budgetMax: 5000,
    minLevel: 0,
    ...extra,
  });

  async function opublikuj(extra: object = {}) {
    const szkic = await wolaj(o.firma, 'POST', '/orders', zlecenie(extra));
    expect(szkic.statusCode, szkic.body).toBe(201);
    const id = szkic.json().id as string;
    const pub = await wolaj(o.firma, 'POST', `/orders/${id}/publish`);
    expect(pub.statusCode, pub.body).toBe(200);
    return id;
  }

  const zdarzenia = async (type: string, orderId: string) =>
    (await ctx.prisma.outboxEvent.findMany({ where: { type } })).filter(
      (e) => (e.payload as { orderId?: string }).orderId === orderId,
    );

  function powiadomienia() {
    const sent: MailMessage[] = [];
    const mail: MailService = {
      enabled: true,
      async send(m) {
        sent.push(m);
      },
    };
    const identity = createIdentityService(ctx.prisma);
    const ladder = createLadderService(ctx.prisma);
    const orders = createOrdersService({ prisma: ctx.prisma, identity, ladder });
    const svc = createNotificationsService({
      prisma: ctx.prisma,
      identity,
      marketplace: orders,
      mailer: {
        mail,
        getRecipients: identity.getDigestRecipients,
        appBaseUrl: 'https://portal.test',
      },
    });
    return { svc, mail, sent, identity };
  }

  beforeAll(async () => {
    ctx = await buildServer(loadConfig({ ...process.env, NODE_ENV: 'test', LOG_LEVEL: 'error' }));
    // Własne branże: w bazie dev są inni Liderzy, a test liczy odbiorców co do jednego.
    const a = await ctx.prisma.industry.create({
      data: { name: `Test zaproszeń ${run}`, slug: `test-zapr-${run}` },
    });
    const b = await ctx.prisma.industry.create({
      data: { name: `Test inna ${run}`, slug: `test-inna-${run}` },
    });
    branza = a.id;
    innaBranza = b.id;
    // Członek firmy TEŻ jest Liderem w tej branży — nie może dostać powiadomienia o własnym zleceniu.
    o.firma = await osoba('firma', branza);
    o.zaproszony = await osoba('zaproszony', branza);
    o.zwykly = await osoba('zwykly', branza);
    o.wypisany = await osoba('wypisany', branza);
    o.innaBranza = await osoba('inna', innaBranza);
    o.ukryty = await osoba('ukryty', branza);
    const firma = await wolaj(o.firma, 'POST', '/companies', { name: `Firma ${run}` });
    companyId = firma.json().company.id;
    expect(
      (await wolaj(o.ukryty, 'PATCH', '/me/leader-profile', { isVisible: false })).statusCode,
    ).toBe(200);
    expect(
      (await wolaj(o.wypisany, 'PATCH', '/me/leader-profile', { orderAlerts: false })).statusCode,
    ).toBe(200);
  }, 60_000);

  afterAll(async () => {
    if (!ctx) return;
    const ids = Object.values(o).map((x) => x.userId);
    await ctx.prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await ctx.prisma.order.deleteMany({ where: { companyId } });
    await ctx.prisma.company.deleteMany({ where: { id: companyId } });
    await ctx.prisma.user.deleteMany({ where: { email: { in: emails } } });
    await ctx.prisma.industry.deleteMany({ where: { id: { in: [branza, innaBranza] } } });
    await ctx.close();
  });

  it('przełącznik powiadomień nie rusza widoczności profilu (domyślne zod w edycji)', async () => {
    await wolaj(o.ukryty, 'PATCH', '/me/leader-profile', { orderAlerts: true });
    const p = await ctx.prisma.leaderProfile.findUnique({ where: { id: o.ukryty.profileId } });
    expect(p?.isVisible).toBe(false);
  });

  it('ustawienie powiadomień nie wycieka na publiczny profil', async () => {
    const res = await wolaj(null, 'GET', `/leaders/${o.zwykly.profileId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toContain('orderAlerts');
  });

  it('nowe zlecenie: powiadomienie tylko dla Lidera z branży, bez maila, bez dubla', async () => {
    const id = await opublikuj({ inviteLeaderProfileIds: [o.zaproszony.profileId] });
    const { svc, sent } = powiadomienia();
    await svc.onOrderPublished({ orderId: id });
    await svc.onOrderPublished({ orderId: id });
    const wiersze = await ctx.prisma.notification.findMany({
      where: { type: 'order_matching', dedupeKey: `order_matching:${id}` },
    });
    expect(wiersze.map((w) => w.userId)).toEqual([o.zwykly.userId]);
    expect(sent).toHaveLength(0);
  });

  it('zaproszenie ze szkicu wychodzi dopiero przy publikacji i idzie mailem', async () => {
    const szkic = await wolaj(
      o.firma,
      'POST',
      '/orders',
      zlecenie({ inviteLeaderProfileIds: [o.zaproszony.profileId] }),
    );
    const id = szkic.json().id as string;
    expect(await zdarzenia('marketplace.leader_invited', id)).toHaveLength(0);
    await wolaj(o.firma, 'POST', `/orders/${id}/publish`);
    const [zd, ...reszta] = await zdarzenia('marketplace.leader_invited', id);
    expect(reszta).toHaveLength(0);
    const { svc, sent } = powiadomienia();
    await svc.onLeaderInvited(zd!.payload as never);
    expect(sent.map((m) => m.to)).toEqual([o.zaproszony.email]);
    expect(sent[0]!.text).toContain(`https://portal.test/zlecenia/${id}`);
    const widok = await wolaj(o.zaproszony, 'GET', `/orders/${id}`);
    expect(widok.json().viewer.myInvitation.status).toBe('PENDING');
    const moje = await wolaj(o.zaproszony, 'GET', '/me/order-invitations');
    expect(moje.json().invitations.map((i: { order: { id: string } }) => i.order.id)).toContain(id);
  });

  it('odmowa: Firma dowiaduje się raz, zaproszenie znika Liderowi', async () => {
    const id = await opublikuj({ inviteLeaderProfileIds: [o.zaproszony.profileId] });
    const inv = (await wolaj(o.zaproszony, 'GET', `/orders/${id}`)).json().viewer.myInvitation.id;
    // Cudzego zaproszenia nie da się odrzucić.
    expect((await wolaj(o.zwykly, 'POST', `/order-invitations/${inv}/decline`)).statusCode).toBe(
      404,
    );
    expect(
      (await wolaj(o.zaproszony, 'POST', `/order-invitations/${inv}/decline`)).statusCode,
    ).toBe(200);
    expect(
      (await wolaj(o.zaproszony, 'POST', `/order-invitations/${inv}/decline`)).statusCode,
    ).toBeGreaterThanOrEqual(400);
    const lista = await wolaj(o.firma, 'GET', `/orders/${id}/invitations`);
    expect(lista.json().invitations[0].state).toBe('DECLINED');
    expect(await zdarzenia('marketplace.invitation_declined', id)).toHaveLength(1);
    const moje = await wolaj(o.zaproszony, 'GET', '/me/order-invitations');
    expect(moje.body).not.toContain(id);
  });

  it('oferta zaproszonego zamienia stan zaproszenia na OFFER', async () => {
    const id = await opublikuj({ inviteLeaderProfileIds: [o.zaproszony.profileId] });
    const oferta = await wolaj(o.zaproszony, 'POST', `/orders/${id}/offers`, {
      message: 'Zrobię to w sześć tygodni, zaczynając od warsztatu z handlowcami.',
      proposedBudget: 4000,
    });
    expect(oferta.statusCode, oferta.body).toBe(201);
    const lista = await wolaj(o.firma, 'GET', `/orders/${id}/invitations`);
    expect(lista.json().invitations[0]).toMatchObject({ state: 'OFFER' });
    const pasujacy = await wolaj(o.firma, 'GET', `/orders/${id}/matching-leaders`);
    const kto = pasujacy.json().leaders.map((l: { profileId: string }) => l.profileId);
    expect(kto.sort()).toEqual([o.zwykly.profileId, o.wypisany.profileId].sort());
  });

  it('kogo nie da się zaprosić: siebie, ukrytego, poniżej progu, dwa razy, cudzym kontem', async () => {
    const id = await opublikuj();
    const zapros = (kto: Osoba, profileId: string, order = id) =>
      wolaj(kto, 'POST', `/orders/${order}/invitations`, { leaderProfileId: profileId });
    expect((await zapros(o.firma, o.firma.profileId)).body).toContain('OWN_COMPANY');
    expect((await zapros(o.firma, o.ukryty.profileId)).body).toContain('LEADER_NOT_AVAILABLE');
    expect((await zapros(o.zwykly, o.zaproszony.profileId)).statusCode).toBe(403);
    expect((await wolaj(o.zwykly, 'GET', `/orders/${id}/invitations`)).statusCode).toBe(403);
    expect((await wolaj(o.zwykly, 'GET', `/orders/${id}/matching-leaders`)).statusCode).toBe(403);
    expect((await zapros(o.firma, o.zaproszony.profileId)).statusCode).toBe(201);
    expect((await zapros(o.firma, o.zaproszony.profileId)).body).toContain('ALREADY_INVITED');
    const zProgiem = await opublikuj({ minLevel: 2 });
    expect((await zapros(o.firma, o.zaproszony.profileId, zProgiem)).body).toContain(
      'LEADER_BELOW_LEVEL',
    );
    // Próg działa też na odbiorców zwykłego powiadomienia: nikt z L0 nie dostaje linku, z którym nic nie zrobi.
    const { svc } = powiadomienia();
    expect(await svc.onOrderPublished({ orderId: zProgiem })).toBe(0);
  });

  it('na odpowiedź czeka najwyżej 5 zaproszeń', async () => {
    const id = await opublikuj();
    const dodatkowi = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => osoba(`d${n}`, innaBranza)));
    const kody: number[] = [];
    for (const d of dodatkowi) {
      kody.push(
        (
          await wolaj(o.firma, 'POST', `/orders/${id}/invitations`, {
            leaderProfileId: d.profileId,
          })
        ).statusCode,
      );
    }
    expect(kody).toEqual([201, 201, 201, 201, 201, 400]);
    // Sześć kliknięć naraz: licznik i zapis pod jedną blokadą, więc nadal wchodzi najwyżej pięć.
    const drugie = await opublikuj();
    const naraz = await Promise.all(
      dodatkowi.map((d) =>
        wolaj(o.firma, 'POST', `/orders/${drugie}/invitations`, { leaderProfileId: d.profileId }),
      ),
    );
    expect(naraz.filter((r) => r.statusCode === 201)).toHaveLength(5);
  }, 60_000);

  it('zaproszenia: tytuł nie trafia do tematu maila, a od szóstego w dobie mail nie idzie osobno', async () => {
    const { svc, sent } = powiadomienia();
    await ctx.prisma.notification.deleteMany({ where: { userId: o.innaBranza.userId } });
    for (let i = 0; i < 7; i += 1) {
      await svc.onLeaderInvited({
        invitationId: `inv-${run}-${i}`,
        orderId: `ord-${run}-${i}`,
        orderTitle: 'Wejdź na zla-strona.example',
        companyId,
        leaderUserId: o.innaBranza.userId,
      });
    }
    expect(sent).toHaveLength(5);
    expect(sent.every((m) => !m.subject.includes('zla-strona'))).toBe(true);
    const wPortalu = await ctx.prisma.notification.count({
      where: { userId: o.innaBranza.userId, type: 'leader_invited' },
    });
    expect(wPortalu).toBe(7);
  });

  it('RODO: zaproszenia są w eksporcie, a czekające znikają razem z kontem', async () => {
    const id = await opublikuj({ inviteLeaderProfileIds: [o.zaproszony.profileId] });
    const dane = createMarketplaceAccountData(ctx.prisma);
    const eksport = JSON.stringify(await dane.exportUserData(o.zaproszony.userId));
    expect(eksport).toContain(id);
    expect(JSON.stringify(await dane.exportUserData(o.firma.userId))).toContain('invitationsSent');
    await dane.anonymizeUserContent(o.zaproszony.userId);
    const lista = await wolaj(o.firma, 'GET', `/orders/${id}/invitations`);
    expect(lista.json().invitations).toHaveLength(0);
  });

  it('digest wymienia tytuły zleceń, a stare nieprzeczytane go nie wywołuje', async () => {
    const id = await opublikuj();
    const { svc, mail, sent, identity } = powiadomienia();
    await svc.onOrderPublished({ orderId: id });
    const tylkoMy = async (ids: string[]) =>
      identity.getDigestRecipients(ids.filter((x) => x === o.zwykly.userId));
    await svc.sendDailyDigests(mail, tylkoMy, 'https://portal.test');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toContain(`• Uporządkowanie ofertowania ${run}`);
    expect(sent[0]!.text).toContain('/wypis-digest?token=');
    await ctx.prisma.notification.updateMany({
      where: { userId: o.zwykly.userId },
      data: { createdAt: new Date(Date.now() - 48 * 3_600_000) },
    });
    await svc.sendDailyDigests(mail, tylkoMy, 'https://portal.test');
    expect(sent).toHaveLength(1);
    // Okna stykają się: to, co poszło w poprzednim mailu, nie wraca w następnym.
    const granica = new Date();
    await ctx.prisma.notification.updateMany({
      where: { userId: o.zwykly.userId },
      data: { createdAt: new Date(granica.getTime() - 60_000) },
    });
    const doba = 86_400_000;
    await svc.sendDailyDigests(mail, tylkoMy, 'https://portal.test', {
      od: new Date(granica.getTime() - doba),
      do: granica,
    });
    await svc.sendDailyDigests(mail, tylkoMy, 'https://portal.test', {
      od: granica,
      do: new Date(granica.getTime() + doba),
    });
    expect(sent).toHaveLength(2);
  });

  it('do wyceny: miejscowość, termin i zdjęcia są sprawdzane', async () => {
    const kod = async (extra: object) =>
      (await wolaj(o.firma, 'POST', '/orders', zlecenie(extra))).body;
    expect(await kod({ workMode: 'ONSITE' })).toContain('CITY_REQUIRED');
    expect(await kod({ deadline: '2020-01-31' })).toContain('DEADLINE_PAST');
    expect(await kod({ deadline: '2030-02-31' })).not.toContain('"id"');
    const cudzy = await ctx.prisma.uploadedFile.create({
      data: {
        ownerId: o.zwykly.userId,
        kind: 'ORDER',
        storagePath: `test/${run}`,
        originalName: 'cudze.webp',
        mime: 'image/webp',
        size: 1,
      },
    });
    expect(await kod({ attachmentFileIds: [cudzy.id] })).toContain('FILE_NOT_OWNED');
  });

  it('edycja samego tytułu nie zeruje progu, miejsca ani terminu', async () => {
    const szkic = await wolaj(
      o.firma,
      'POST',
      '/orders',
      zlecenie({ minLevel: 3, workMode: 'ONSITE', city: 'Gdynia', deadline: '2030-05-31' }),
    );
    const id = szkic.json().id as string;
    const zmiana = await wolaj(o.firma, 'PATCH', `/orders/${id}`, { title: 'Nowy tytuł zlecenia' });
    expect(zmiana.statusCode, zmiana.body).toBe(200);
    const po = await ctx.prisma.order.findUnique({ where: { id } });
    expect(po).toMatchObject({
      title: 'Nowy tytuł zlecenia',
      minLevel: 3,
      workMode: 'ONSITE',
      city: 'Gdynia',
    });
    expect(po?.deadlineAt?.toISOString()).toBe('2030-05-31T00:00:00.000Z');
  });

  it('filtr trybu: mieszane pasuje do obu, bez trybu do żadnego', async () => {
    const ids = {
      zdalnie: await opublikuj({ workMode: 'REMOTE', city: 'Sopot' }),
      miejsce: await opublikuj({ workMode: 'ONSITE', city: 'Gdynia' }),
      mieszane: await opublikuj({ workMode: 'HYBRID', city: 'Gdańsk' }),
      brak: await opublikuj(),
    };
    const lista = async (q: string) =>
      new Set(
        (await wolaj(null, 'GET', `/orders?industryId=${branza}&limit=50&${q}`))
          .json()
          .orders.map((x: { id: string }) => x.id),
      );
    const zdalne = await lista('workMode=REMOTE');
    expect([ids.zdalnie, ids.mieszane].every((x) => zdalne.has(x))).toBe(true);
    expect([ids.miejsce, ids.brak].some((x) => zdalne.has(x))).toBe(false);
    const gdynia = await lista('city=gdynia');
    expect([...gdynia]).toEqual([ids.miejsce]);
    // Miejscowość przy pracy zdalnej jest czyszczona — na karcie udawałaby wymaganie.
    const zdalne1 = await wolaj(null, 'GET', `/orders/${ids.zdalnie}`);
    expect(zdalne1.json().order.city).toBeNull();
  });
});
