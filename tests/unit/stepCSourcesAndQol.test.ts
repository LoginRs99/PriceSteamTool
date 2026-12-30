import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { steamAdapter } from '../../src/server/sources/steam.js';
import { itadAdapter } from '../../src/server/sources/itad.js';
import { config } from '../../src/server/config/index.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';
import { exchangeRateService } from '../../src/server/domain/exchangeRate.js';
import { getDb, profileRepo, gameRepo, merchantRepo, offerRepo } from '../../src/server/db/index.js';
import { createApp } from '../../src/server/index.js';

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

describe('Step C: Steam batch GetItems/v1, ITAD prices/v3, FX status API, extended CSV export', () => {
  const originalFetch = global.fetch;
  const origItadKey = config.itadApiKey;
  const origSteamInterval = (steamAdapter as any).queue.minIntervalMs;
  const origSteamJitter = (steamAdapter as any).queue.jitterMs;
  const origItadInterval = (itadAdapter as any).queue.minIntervalMs;
  const origItadJitter = (itadAdapter as any).queue.jitterMs;

  beforeEach(() => {
    circuitBreakers.resetAll();
    (steamAdapter as any).queue.reset();
    (steamAdapter as any).queue.minIntervalMs = 0;
    (steamAdapter as any).queue.jitterMs = 0;
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = 0;
    (itadAdapter as any).queue.jitterMs = 0;
    exchangeRateService.resetRates();
    resetDatabase();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    config.itadApiKey = origItadKey;
    (steamAdapter as any).queue.reset();
    (steamAdapter as any).queue.minIntervalMs = origSteamInterval;
    (steamAdapter as any).queue.jitterMs = origSteamJitter;
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = origItadInterval;
    (itadAdapter as any).queue.jitterMs = origItadJitter;
    exchangeRateService.resetRates();
    vi.restoreAllMocks();
  });

  it('Steam fetchBatchPrices calls IStoreBrowseService/GetItems/v1 with HU country_code', async () => {
    let seenUrl = '';
    global.fetch = async (url: any) => {
      seenUrl = String(url);
      return new Response(JSON.stringify({
        response: {
          store_items: [{
            appid: 1091500,
            best_purchase_option: {
              final_price_in_cents: '2999',
              original_price_in_cents: '5999',
              formatted_final_price: '29,99€',
            },
          }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const res = await steamAdapter.fetchBatchPrices([{ steamAppId: 1091500, title: 'Cyberpunk 2077' }]);
    expect(seenUrl).toContain('IStoreBrowseService/GetItems/v1');
    expect(decodeURIComponent(seenUrl)).toContain('"country_code":"HU"');
    const offers = res.get(1091500) || [];
    expect(offers).toHaveLength(1);
    expect(offers[0].priceEur).toBe(29.99);
    expect(offers[0].originalPriceEur).toBe(59.99);
    expect(offers[0].regionRaw).toBe('HU');
  });

  it('ITAD fetchBatchPricesV3 parses multiple per-shop offers with DRM and voucher code', async () => {
    config.itadApiKey = 'test-key';
    const uuid = '00000000-0000-0000-0000-000000000099';
    global.fetch = async () => new Response(JSON.stringify([{
      id: uuid,
      deals: [
        {
          shop: { id: 61, name: 'Steam' },
          price: { amount: 29.99, currency: 'EUR' },
          regular: { amount: 59.99, currency: 'EUR' },
          drm: [{ name: 'Steam' }],
          url: 'https://itad.link/steam',
        },
        {
          shop: { id: 16, name: 'Fanatical' },
          price: { amount: 24.99, currency: 'EUR' },
          regular: { amount: 59.99, currency: 'EUR' },
          voucher: 'FAN5',
          drm: [{ name: 'Steam' }],
          url: 'https://itad.link/fanatical',
        },
      ],
    }]), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const res = await itadAdapter.fetchBatchPricesV3([uuid], new Map([[uuid, 1091500]]), { vouchers: true });
    const offers = res.get(1091500) || [];
    expect(offers).toHaveLength(2);
    expect(offers[1].merchantName).toBe('Fanatical');
    expect(offers[1].voucherCode).toBe('FAN5');
    expect(offers[1].activationPlatform).toBe('steam');
  });

  it('GET /api/exchange-rates exposes isFallback and null lastFetchedAt when static fallback active', async () => {
    const app = await createApp();
    try {
      const res = await app.inject({ method: 'GET', url: '/api/exchange-rates' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.isFallback).toBe(true);
      expect(body.lastFetchedAt).toBeNull();
      expect(body.rateAgeHours).toBeNull();
    } finally {
      await app.close();
    }
  });

  it('GET /api/export/offers.csv?extended=true includes edition, platform, region, voucher, and confidence', async () => {
    const profile = profileRepo.create('CSVExt', '76561198000000020');
    const game = gameRepo.upsert({ steamAppId: 912001, title: 'CSV Extended Game', basePriceEur: 39.99 });
    gameRepo.syncWishlistEntries(profile.id, [{ steamAppId: 912001, title: 'CSV Extended Game', priority: 1, basePriceEur: 39.99 }]);
    const store = merchantRepo.getOrCreate('fan_csv', 'Fanatical', true, 'https://fanatical.com');
    offerRepo.upsertOffer({
      gameId: game.id, merchantId: store.id, productType: 'STEAM_KEY', regionType: 'EU',
      priceEur: 19.99, voucherCode: 'SAVE5', editionKey: 'deluxe', editionName: 'Deluxe Edition',
      identityConfidence: 'CONFIDENT', activationPlatform: 'steam', dealUrl: 'https://fanatical.com/g', sourceCode: 'itad',
    });

    const app = await createApp();
    try {
      const res = await app.inject({ method: 'GET', url: '/api/export/offers.csv?extended=true' });
      expect(res.statusCode).toBe(200);
      const lines = res.body.trim().split(/\r?\n/);
      expect(lines[0]).toContain('edition_name,activation_platform,region_type,voucher_code,identity_confidence');
      expect(lines[1]).toContain('Deluxe Edition,steam,EU,SAVE5,CONFIDENT');
    } finally {
      await app.close();
    }
  });
});
