import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { itadAdapter } from '../../src/server/sources/itad.js';
import { config } from '../../src/server/config/index.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';
import { exchangeRateService } from '../../src/server/domain/exchangeRate.js';
import { getDb, gameRepo } from '../../src/server/db/index.js';

function resetDatabase() {
  const db = getDb();
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM source_observations;
    DELETE FROM price_history;
    DELETE FROM pricing_errors;
    DELETE FROM offers;
    DELETE FROM wishlist_entries;
    DELETE FROM games;
    DELETE FROM merchants;
    DELETE FROM profiles;
    PRAGMA foreign_keys = ON;
  `);
}

describe('ITAD prices/v3 batch sync integration with overview/v2 fallback', () => {
  const originalFetch = global.fetch;
  const origKey = config.itadApiKey;
  const origInterval = (itadAdapter as any).queue.minIntervalMs;
  const origJitter = (itadAdapter as any).queue.jitterMs;

  beforeEach(() => {
    config.itadApiKey = 'test-key';
    circuitBreakers.resetAll();
    exchangeRateService.resetRates();
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = 0;
    (itadAdapter as any).queue.jitterMs = 0;
    resetDatabase();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    config.itadApiKey = origKey;
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = origInterval;
    (itadAdapter as any).queue.jitterMs = origJitter;
    exchangeRateService.resetRates();
    circuitBreakers.resetAll();
    vi.restoreAllMocks();
  });

  it('fetches all per-shop Steam offers via prices/v3 and records game-level historyLow', async () => {
    const uuid = '00000000-0000-0000-0000-000000973810';
    gameRepo.upsert({ steamAppId: 973810, title: 'Journey To The Savage Planet', basePriceEur: 29.99, itadId: uuid });

    let seenUrl = '';
    global.fetch = async (url: any) => {
      seenUrl = String(url);
      return new Response(JSON.stringify([{
        id: uuid,
        historyLow: { amount: 5.99, amountInt: 599, currency: 'EUR' },
        deals: [
          {
            shop: { id: 61, name: 'Steam' },
            price: { amount: 29.99, currency: 'EUR' },
            regular: { amount: 29.99, currency: 'EUR' },
            drm: [{ name: 'Steam' }],
            url: 'https://itad.link/steam',
          },
          {
            shop: { id: 16, name: 'Fanatical' },
            price: { amount: 23.99, currency: 'EUR' },
            regular: { amount: 29.99, currency: 'EUR' },
            voucher: { code: 'OMEN10' },
            drm: [{ name: 'Steam' }],
            url: 'https://itad.link/fanatical',
          },
          {
            shop: { id: 52, name: 'GameBillet' },
            price: { amount: 24.87, currency: 'EUR' },
            regular: { amount: 29.99, currency: 'EUR' },
            voucher: 'GB5',
            drm: [{ name: 'Steam' }],
            url: 'https://itad.link/gamebillet',
          },
        ],
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const res = await itadAdapter.fetchBatchPrices(
      [{ steamAppId: 973810, title: 'Journey To The Savage Planet', itadId: uuid }],
      undefined,
      { usePricesV3: true }
    );

    expect(seenUrl).toContain('games/prices/v3');
    expect(seenUrl).toContain('country=HU');
    expect(seenUrl).toContain('vouchers=true');

    const offers = res.get(973810) || [];
    expect(offers).toHaveLength(3);
    expect(offers.map(o => o.merchantName)).toEqual(['Steam', 'Fanatical', 'GameBillet']);
    expect(offers[1].voucherCode).toBe('OMEN10');
    expect(offers[2].voucherCode).toBe('GB5');
    expect(offers.every(o => o.activationPlatform === 'steam')).toBe(true);

    const updated = gameRepo.getBySteamAppId(973810);
    expect(updated?.historicalLowEur).toBe(5.99);
  });

  it('falls back to overview/v2 when prices/v3 chunk fails', async () => {
    const uuid = '00000000-0000-0000-0000-000000973811';
    const calls: string[] = [];

    global.fetch = async (url: any) => {
      const u = String(url);
      calls.push(u);
      if (u.includes('games/prices/v3')) {
        return new Response('Internal Server Error', { status: 500 });
      }
      return new Response(JSON.stringify({
        prices: [{
          id: uuid,
          current: {
            shop: { name: 'Fanatical' },
            price: { amount: 24.99, currency: 'EUR' },
            regular: { amount: 29.99, currency: 'EUR' },
            drm: [{ name: 'Steam' }],
            url: 'https://itad.link/fallback',
          },
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const res = await itadAdapter.fetchBatchPrices(
      [{ steamAppId: 973811, title: 'Fallback Test', itadId: uuid }],
      undefined,
      { usePricesV3: true }
    );

    expect(calls.some(u => u.includes('games/prices/v3'))).toBe(true);
    expect(calls.some(u => u.includes('games/overview/v2'))).toBe(true);
    const offers = res.get(973811) || [];
    expect(offers).toHaveLength(1);
    expect(offers[0].merchantName).toBe('Fanatical');
    expect(offers[0].priceEur).toBe(24.99);
  });
});
