import { randomInt } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildServer } from '../server';
import type { AppContext } from '../server';
import { loadConfig } from './config';

// Limit globalny liczy się per adres KLIENTA, nie per kontener web.
// Do 01.12 każdy render SSR szedł z adresu kontenera web bez X-Forwarded-For,
// więc wszyscy goście dzielili jeden kubeł 300/min (a `/analytics/hit` — 120/min).
// Ten test pilnuje obu stron: web przekazuje adres i dostaje osobne kubły,
// a nikt nie ucieka limitom (w tym logowania) podrabiając X-Forwarded-For.

const MAX = 3;
const WEB = '172.18.0.6'; // kontener web w sieci Dockera — zaufany pośrednik
// Losowe adresy z puli dokumentacyjnej: klucze limitera w Redis są wspólne
// dla przebiegów, a okno trwa minutę.
const klient = () => `203.0.113.${randomInt(1, 254)}`;

describe('limit zapytań per adres klienta', () => {
  let ctx: AppContext;

  beforeAll(async () => {
    ctx = await buildServer(
      loadConfig({
        ...process.env,
        NODE_ENV: 'test',
        LOG_LEVEL: 'error',
        RATE_LIMIT_MAX: String(MAX),
      }),
    );
  });

  afterAll(async () => {
    if (ctx) await ctx.close();
  });

  const strzal = (remoteAddress: string, xff?: string) =>
    ctx.app.inject({
      method: 'GET',
      url: '/healthz',
      remoteAddress,
      headers: xff ? { 'x-forwarded-for': xff } : {},
    });

  it('SSR przez web: różni klienci mają osobne kubły', async () => {
    const a = klient();
    let b = klient();
    while (b === a) b = klient();
    for (let i = 0; i < MAX; i++) expect((await strzal(WEB, a)).statusCode).toBe(200);
    expect((await strzal(WEB, a)).statusCode).toBe(429);
    expect((await strzal(WEB, b)).statusCode).toBe(200);
  });

  it('podrobiony lewy wpis X-Forwarded-For nie daje nowego kubła', async () => {
    const prawdziwy = klient();
    for (let i = 0; i < MAX; i++) expect((await strzal(WEB, prawdziwy)).statusCode).toBe(200);
    // Klient dopisał coś od siebie; Traefik i web dokładają prawdziwy adres na końcu.
    expect((await strzal(WEB, `6.6.6.${randomInt(1, 254)}, ${prawdziwy}`)).statusCode).toBe(429);
  });

  it('bezpośredni klient spoza sieci prywatnej nie zmienia adresu nagłówkiem', async () => {
    const publiczny = `198.51.100.${randomInt(1, 254)}`;
    for (let i = 0; i < MAX; i++) {
      expect((await strzal(publiczny, `6.6.6.${i + 1}`)).statusCode).toBe(200);
    }
    expect((await strzal(publiczny, '6.6.6.200')).statusCode).toBe(429);
  });
});
