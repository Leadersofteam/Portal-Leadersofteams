// Poradniki Liderów (ADR-012, część darmowa) na realnym MySQL/Redis.
// Pilnuje trzech rzeczy: kto publikuje sam, a kto przez moderatora; że zatwierdzonego tekstu nie da się podmienić;
// i że zdjęty poradnik nie wraca bez człowieka.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildServer } from '../../server';
import type { AppContext } from '../../server';
import { loadConfig } from '../../shared/config';
import type { MailMessage } from '../../shared/mail';
import { createIdentityService } from '../identity/index';
import { createNotificationsService } from '../notifications/index';

const hasInfra = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);
const run = Date.now();
const dlugi = 'Zmierz, zapisz i pokaż klientowi, zanim podasz cenę. '.repeat(5);

interface Osoba {
  cookie: string;
  userId: string;
}

describe.skipIf(!hasInfra)('poradniki Liderów', () => {
  let ctx: AppContext;
  let branza = '';
  const emails: string[] = [];
  const o = {} as Record<'nowy' | 'szczebel1' | 'moderator' | 'czytelnik', Osoba>;

  const wolaj = (
    kto: Osoba | null,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: object,
  ) =>
    ctx.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: kto ? { cookie: kto.cookie } : {},
      ...(payload ? { payload } : {}),
    });

  async function osoba(klucz: string, lider: boolean): Promise<Osoba> {
    const email = `porad-${klucz}-${run}@example.com`;
    emails.push(email);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: { email, password: 'super-tajne-haslo-1', displayName: `Osoba ${klucz}` },
    });
    const raw = res.headers['set-cookie'];
    const kto = {
      cookie: String(Array.isArray(raw) ? raw[0] : raw).split(';')[0] ?? '',
      userId: res.json().user.id as string,
    };
    if (lider) {
      const p = await wolaj(kto, 'POST', '/me/leader-profile', {
        industryId: branza,
        headline: 'Prowadzę remonty od A do Z',
      });
      expect(p.statusCode, p.body).toBe(201);
    }
    return kto;
  }

  const poradnik = (extra: object = {}) => ({
    title: `Jak przygotować łazienkę do wyceny ${run}`,
    summary: 'Dla kogoś, kto pierwszy raz zleca remont łazienki i chce porównywalnych ofert.',
    industryId: branza,
    lessons: [
      { title: 'Zmierz pomieszczenie', body: dlugi },
      { title: 'Zrób zdjęcia instalacji', body: dlugi },
    ],
    ...extra,
  });

  async function szkic(kto: Osoba, extra: object = {}) {
    const res = await wolaj(kto, 'POST', '/guides', poradnik(extra));
    expect(res.statusCode, res.body).toBe(201);
    return res.json() as { id: string; slug: string; status: string };
  }

  const publiczny = async (slug: string) =>
    (await wolaj(null, 'GET', `/guides/slug/${slug}`)).statusCode;

  beforeAll(async () => {
    ctx = await buildServer(loadConfig({ ...process.env, NODE_ENV: 'test', LOG_LEVEL: 'error' }));
    const b = await ctx.prisma.industry.create({
      data: { name: `Test poradników ${run}`, slug: `test-porad-${run}` },
    });
    branza = b.id;
    o.nowy = await osoba('nowy', true);
    o.szczebel1 = await osoba('szczebel1', true);
    o.czytelnik = await osoba('czytelnik', false);
    const mod = await osoba('moderator', false);
    await ctx.prisma.user.update({ where: { id: mod.userId }, data: { role: 'MODERATOR' } });
    // Rola siedzi w sesji — moderator loguje się ponownie, jak w prawdziwym życiu.
    const login = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: `porad-moderator-${run}@example.com`, password: 'super-tajne-haslo-1' },
    });
    const raw = login.headers['set-cookie'];
    o.moderator = {
      ...mod,
      cookie: String(Array.isArray(raw) ? raw[0] : raw).split(';')[0] ?? '',
    };
    await ctx.prisma.ladderState.upsert({
      where: { userId: o.szczebel1.userId },
      update: { level: 1 },
      create: { userId: o.szczebel1.userId, level: 1, rulesetVersion: 'test' },
    });
  }, 60_000);

  afterAll(async () => {
    if (!ctx) return;
    const ids = Object.values(o).map((x) => x.userId);
    await ctx.prisma.moderationCase.deleteMany({ where: { reportedByUserId: { in: ids } } });
    await ctx.prisma.guide.deleteMany({ where: { authorUserId: { in: ids } } });
    await ctx.prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await ctx.prisma.user.deleteMany({ where: { email: { in: emails } } });
    await ctx.prisma.industry.deleteMany({ where: { id: branza } });
    await ctx.close();
  });

  it('bez profilu Lidera nie da się napisać poradnika, a szkic jest niewidoczny dla innych', async () => {
    const bez = await wolaj(o.czytelnik, 'POST', '/guides', poradnik());
    expect(bez.statusCode).toBe(400);
    expect(bez.json().error.code).toBe('PROFILE_REQUIRED');

    const g = await szkic(o.nowy);
    expect(g.slug).toMatch(/^jak-przygotowac-lazienke-do-wyceny-/);
    expect(await publiczny(g.slug)).toBe(404);
    // Cudzy szkic: 404, nie 403 — odmowa zdradzałaby, że istnieje.
    expect((await wolaj(o.szczebel1, 'GET', `/me/guides/${g.id}`)).statusCode).toBe(404);
    expect((await wolaj(o.szczebel1, 'PUT', `/guides/${g.id}`, poradnik())).statusCode).toBe(404);
    expect((await wolaj(o.szczebel1, 'DELETE', `/guides/${g.id}`)).statusCode).toBe(404);
  });

  it('szkic wolno zapisać w połowie zdania, ale nie opublikować', async () => {
    const g = await szkic(o.szczebel1, { summary: '', lessons: [{ title: 'Na razie tytuł' }] });
    const wstep = await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`);
    expect(wstep.statusCode).toBe(400);
    expect(wstep.json().error.message).toContain('Wstęp jest za krótki');
    await wolaj(
      o.szczebel1,
      'PUT',
      `/guides/${g.id}`,
      poradnik({ lessons: [{ title: 'Pełna', body: dlugi }, { title: 'Pusta' }] }),
    );
    const czesc = await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`);
    expect(czesc.json().error.message).toContain('Część 2 jest za krótka');
  });

  it('od poziomu 1 publikacja od razu; strona pokazuje autora i części po kolei', async () => {
    const g = await szkic(o.szczebel1);
    const pub = await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`);
    expect(pub.json().status).toBe('PUBLISHED');
    const res = await wolaj(null, 'GET', `/guides/slug/${g.slug}`);
    expect(res.statusCode).toBe(200);
    const { guide } = res.json();
    expect(guide.lessons.map((l: { title: string }) => l.title)).toEqual([
      'Zmierz pomieszczenie',
      'Zrób zdjęcia instalacji',
    ]);
    expect(guide.author).toMatchObject({ displayName: 'Osoba szczebel1', level: 1 });
    expect(guide.author.profileId).toBeTruthy();
    // Stan i notatka moderatora to rozmowa autora z moderatorem, nie treść publiczna.
    expect(guide).not.toHaveProperty('moderatorNote');
    expect(guide).not.toHaveProperty('status');

    const lista = await wolaj(null, 'GET', `/guides?industryId=${branza}`);
    expect(lista.json().guides.map((x: { id: string }) => x.id)).toEqual([g.id]);
    expect(lista.json().guides[0].lessonCount).toBe(2);
    const szukaj = await wolaj(null, 'GET', `/search?q=${run}&scope=guides`);
    expect(szukaj.json().guides.map((x: { id: string }) => x.id)).toContain(g.id);

    // Poprawka autora z poziomem zostaje na żywo i nie zmienia adresu.
    const zapis = await wolaj(
      o.szczebel1,
      'PUT',
      `/guides/${g.id}`,
      poradnik({ title: `Zupełnie inny tytuł ${run}` }),
    );
    expect(zapis.json()).toMatchObject({ status: 'PUBLISHED', slug: g.slug });
    // Opublikowanego nie da się rozebrać do pustej strony ani skasować jednym kliknięciem.
    const pusty = await wolaj(o.szczebel1, 'PUT', `/guides/${g.id}`, poradnik({ summary: '' }));
    expect(pusty.statusCode).toBe(400);
    expect((await wolaj(o.szczebel1, 'DELETE', `/guides/${g.id}`)).statusCode).toBe(409);
  });

  it('niżej: moderator zwraca z uwagą, zatwierdza, a każda zmiana wraca do niego', async () => {
    const g = await szkic(o.nowy);
    const wyslany = await wolaj(o.nowy, 'POST', `/guides/${g.id}/submit`);
    expect(wyslany.json().status).toBe('PENDING');
    expect(await publiczny(g.slug)).toBe(404);

    expect((await wolaj(o.nowy, 'GET', '/moderation/guides')).statusCode).toBe(403);
    const wersja = async () => {
      const { guides } = (await wolaj(o.moderator, 'GET', '/moderation/guides')).json() as {
        guides: Array<{ id: string; updatedAt: string }>;
      };
      return guides.find((x) => x.id === g.id)!.updatedAt;
    };
    let version = await wersja();
    expect(
      (
        await wolaj(o.nowy, 'POST', `/moderation/guides/${g.id}/decision`, {
          decision: 'APPROVE',
          version,
        })
      ).statusCode,
    ).toBe(403);

    const bezPowodu = await wolaj(o.moderator, 'POST', `/moderation/guides/${g.id}/decision`, {
      decision: 'RETURN',
      version,
    });
    expect(bezPowodu.statusCode).toBe(400);
    const zwrot = await wolaj(o.moderator, 'POST', `/moderation/guides/${g.id}/decision`, {
      decision: 'RETURN',
      version,
      note: 'Dopisz, czym zmierzyć pion.',
    });
    expect(zwrot.json().status).toBe('DRAFT');
    expect((await wolaj(o.nowy, 'GET', `/me/guides/${g.id}`)).json().guide.moderatorNote).toBe(
      'Dopisz, czym zmierzyć pion.',
    );

    await wolaj(o.nowy, 'POST', `/guides/${g.id}/submit`);
    // Autor podmienia czekający tekst, gdy moderator czyta poprzedni: zgoda na nieprzeczytaną wersję nie przechodzi.
    const przeczytana = await wersja();
    await wolaj(o.nowy, 'PUT', `/guides/${g.id}`, poradnik({ title: 'Podmieniony po cichu' }));
    const spozniona = await wolaj(o.moderator, 'POST', `/moderation/guides/${g.id}/decision`, {
      decision: 'APPROVE',
      version: przeczytana,
    });
    expect(spozniona.statusCode).toBe(409);
    expect(await publiczny(g.slug)).toBe(404);
    version = await wersja();
    const zgoda = await wolaj(o.moderator, 'POST', `/moderation/guides/${g.id}/decision`, {
      decision: 'APPROVE',
      version,
    });
    expect(zgoda.json().status).toBe('PUBLISHED');
    expect(await publiczny(g.slug)).toBe(200);
    // Druga decyzja o tym samym (dwie karty przeglądarki) nie przechodzi.
    expect(
      (
        await wolaj(o.moderator, 'POST', `/moderation/guides/${g.id}/decision`, {
          decision: 'APPROVE',
          version,
        })
      ).statusCode,
    ).toBe(409);

    // Zatwierdzonego tekstu nie da się podmienić na inny z pominięciem człowieka.
    const zmiana = await wolaj(
      o.nowy,
      'PUT',
      `/guides/${g.id}`,
      poradnik({ title: 'Reklama kasyna' }),
    );
    expect(zmiana.json().status).toBe('PENDING');
    expect(await publiczny(g.slug)).toBe(404);
  });

  it('zgłoszony i zdjęty poradnik nie wraca bez moderatora, nawet przez wycofanie do szkicu', async () => {
    const g = await szkic(o.szczebel1);
    await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`);
    const zgl = await wolaj(o.czytelnik, 'POST', '/reports', {
      subjectType: 'GUIDE',
      subjectId: g.id,
      reason: 'To przepisany cudzy tekst.',
    });
    expect(zgl.statusCode, zgl.body).toBeLessThan(300);
    const sprawy = await wolaj(o.moderator, 'GET', '/moderation/cases?status=OPEN');
    const sprawa = sprawy.json().cases.find((x: { subjectId: string }) => x.subjectId === g.id);
    expect(sprawa.subject).toMatchObject({ canHide: true, context: { slug: g.slug } });
    const zdjecie = await wolaj(o.moderator, 'POST', `/moderation/cases/${sprawa.id}/resolve`, {
      action: 'HIDE',
      note: 'Przepisany cudzy tekst.',
    });
    expect(zdjecie.statusCode, zdjecie.body).toBeLessThan(300);
    expect(await publiczny(g.slug)).toBe(404);

    // Autor ma poziom 1, a mimo to publikacja idzie do człowieka…
    expect((await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`)).json().status).toBe(
      'PENDING',
    );
    // …także gdy cofnie poradnik do szkicu i spróbuje „od nowa”.
    expect((await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/withdraw`)).json().status).toBe(
      'DRAFT',
    );
    expect((await wolaj(o.szczebel1, 'POST', `/guides/${g.id}/submit`)).json().status).toBe(
      'PENDING',
    );
  });

  it('cudzego zdjęcia nie da się wkleić do poradnika', async () => {
    const plik = await ctx.prisma.uploadedFile.create({
      data: {
        ownerId: o.nowy.userId,
        kind: 'ACADEMY',
        originalName: 'a.webp',
        mime: 'image/webp',
        size: 1,
        storagePath: `test/${run}`,
      },
    });
    const lessons = [{ title: 'Ze zdjęciem', body: dlugi, imageFileIds: [plik.id] }];
    const cudzy = await wolaj(o.szczebel1, 'POST', '/guides', poradnik({ lessons }));
    expect(cudzy.statusCode).toBeGreaterThanOrEqual(400);
    expect((await szkic(o.nowy, { lessons })).status).toBe('DRAFT');
    await ctx.prisma.uploadedFile.delete({ where: { id: plik.id } });
  });

  it('powiadomienia: moderator dostaje mail o czekającym, autor o decyzji — raz', async () => {
    const sent: MailMessage[] = [];
    const identity = createIdentityService(ctx.prisma);
    const svc = createNotificationsService({
      prisma: ctx.prisma,
      identity: {
        getCompanyMemberUserIds: identity.getCompanyMemberUserIds,
        // Tylko moderator z tego testu: w bazie dev są inni i nie mają dostać powiadomień o danych testowych.
        getModeratorUserIds: async () =>
          (await identity.getModeratorUserIds()).filter((id) => id === o.moderator.userId),
      },
      mailer: {
        mail: {
          enabled: true,
          async send(m) {
            sent.push(m);
          },
        },
        getRecipients: identity.getDigestRecipients,
        appBaseUrl: 'https://portal.test',
      },
    });
    const zgloszenie = { guideId: 'g1', title: 'Łazienka', submittedAt: `${run}` };
    expect(await svc.onGuideSubmitted(zgloszenie)).toBe(1);
    expect(await svc.onGuideSubmitted(zgloszenie)).toBe(0);
    const decyzja = {
      guideId: 'g1',
      slug: 'lazienka-1',
      title: 'Łazienka',
      authorUserId: o.nowy.userId,
      decidedAt: `${run}`,
    };
    expect(await svc.onGuideReturned({ ...decyzja, note: 'Dopisz wymiary.' })).toBe(1);
    expect(await svc.onGuideApproved(decyzja)).toBe(1);
    expect(sent.map((m) => m.subject)).toEqual([
      expect.stringContaining('Poradnik do sprawdzenia'),
      expect.stringContaining('Poradnik do poprawy'),
      expect.stringContaining('Twój poradnik jest opublikowany'),
    ]);
    expect(sent[1]?.text).toContain('Dopisz wymiary.');
  });

  it('RODO: eksport niesie poradniki, a usunięcie konta je kasuje', async () => {
    const identyfikator = o.nowy.userId;
    const eksport = await wolaj(o.nowy, 'GET', '/me/export');
    expect(JSON.stringify(eksport.json())).toContain(`Jak przygotować łazienkę do wyceny ${run}`);
    const { createAcademyAccountData } = await import('./account');
    await createAcademyAccountData(ctx.prisma).anonymizeUserContent(identyfikator);
    expect(await ctx.prisma.guide.count({ where: { authorUserId: identyfikator } })).toBe(0);
  });
});
