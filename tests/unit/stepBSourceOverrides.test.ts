import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo, sourceOverrideRepo } from '../../src/server/db/index.js';
import { nexardaAdapter } from '../../src/server/sources/nexarda.js';
import { syncOrchestrator } from '../../src/server/sync/orchestrator.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';
import { createApp } from '../../src/server/index.js';

function resetDatabase() {
  const db = getDb();
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM game_source_overrides;
    DELETE FROM source_observations;
    DELETE FROM price_history;
    DELETE FROM pricing_errors;
    DELETE FROM offers;
    DELETE FROM wishlist_entries;
    DELETE FROM games;
    DELETE FROM merchants;
    PRAGMA foreign_keys = ON;
  `);
}

describe('Step B: Manual source match overrides, disable bad match, and offer validity', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    circuitBreakers.resetAll();
    nexardaAdapter.clearCache();
    nexardaAdapter.clearQueue();
    resetDatabase();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('respects manual NEXARDA ID override (Screamer 2026 vs 1995) without auto-clearing', async () => {
    const game = gameRepo.upsert({ steamAppId: 911001, title: 'Screamer', basePriceEur: 49.99, releaseDate: '2026-03-01' });
    sourceOverrideRepo.upsert({ gameId: game.id, sourceCode: 'nexarda', externalId: '2026001', note: 'New 2026 remake' });

    global.fetch = async () => new Response(JSON.stringify({
      success: true,
      code: 'game_prices_found',
      info: { id: 2026001, name: 'Screamer (2026)', slug: 'screamer-2026' },
      prices: {
        currency: 'EUR',
        list: [{
          url: 'https://www.eneba.com/screamer-2026',
          store: { name: 'Eneba', type: 'Marketplace', official: false },
          edition: 'Standard Edition',
          region: 'Global',
          platform: 'Steam',
          available: true,
          price: 34.99,
        }],
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const offers = await nexardaAdapter.fetchPricesForGame(911001, 'Screamer', undefined, '2026-03-01');
    expect(offers).toHaveLength(1);
    expect(offers[0].priceEur).toBe(34.99);
    // Manual override must still be intact
    expect(sourceOverrideRepo.get(game.id, 'nexarda')?.externalId).toBe('2026001');
  });

  it('skips disabled source in refreshGame and invalidates old wrong offers via API', async () => {
    const game = gameRepo.upsert({ steamAppId: 911002, title: 'Screamer Old Test', basePriceEur: 49.99 });
    const store = merchantRepo.getOrCreate('eneba_sb', 'Eneba', false, 'https://eneba.com');
    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: store.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 2.99,
      dealUrl: 'https://eneba.com/screamer-1995',
      sourceCode: 'nexarda',
    });

    const app = await createApp();
    try {
      const res = await app.inject({
        method: 'POST',
        url: `/api/games/${game.id}/source-overrides`,
        payload: { sourceCode: 'nexarda', isDisabled: true, note: 'Wrong 1995 match', invalidateExisting: true },
      });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.invalidatedCount).toBe(1);
      expect(offerRepo.getOffersForGame(game.id)[0].isValid).toBe(false);

      const refresh = await syncOrchestrator.refreshGame(game.id, { sources: ['nexarda'] });
      expect(refresh.sourcesSkipped).toContain('nexarda');
    } finally {
      await app.close();
    }
  });

  it('toggles individual offer validity and recomputes best deal', async () => {
    const game = gameRepo.upsert({ steamAppId: 911003, title: 'Offer Validity Test', basePriceEur: 29.99 });
    const storeA = merchantRepo.getOrCreate('a_sb', 'WrongStore', false, 'https://a.example');
    const storeB = merchantRepo.getOrCreate('b_sb', 'RightStore', true, 'https://b.example');

    const bad = offerRepo.upsertOffer({
      gameId: game.id, merchantId: storeA.id, productType: 'STEAM_KEY', regionType: 'GLOBAL',
      priceEur: 4.99, dealUrl: 'https://a.example', sourceCode: 'nexarda',
    });
    const good = offerRepo.upsertOffer({
      gameId: game.id, merchantId: storeB.id, productType: 'DIRECT_PURCHASE', regionType: 'GLOBAL',
      priceEur: 14.99, dealUrl: 'https://b.example', sourceCode: 'steam',
    });

    const app = await createApp();
    try {
      const res = await app.inject({
        method: 'POST',
        url: `/api/offers/${bad.id}/validity`,
        payload: { isValid: false },
      });
      expect(res.statusCode).toBe(200);
      const offers = offerRepo.getOffersForGame(game.id);
      expect(offers.find(o => o.id === bad.id)?.isBestDeal).toBe(false);
      expect(offers.find(o => o.id === good.id)?.isBestDeal).toBe(true);
    } finally {
      await app.close();
    }
  });
});
