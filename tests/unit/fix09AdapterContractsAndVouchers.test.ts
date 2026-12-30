import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo } from '../../src/server/db/index.js';
import { nexardaAdapter } from '../../src/server/sources/nexarda.js';
import { superDuperBundleAdapter } from '../../src/server/sources/superduperbundle.js';
import { itadAdapter } from '../../src/server/sources/itad.js';
import { exchangeRateService } from '../../src/server/domain/exchangeRate.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';
import { config } from '../../src/server/config/index.js';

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
    PRAGMA foreign_keys = ON;
  `);
}

describe('Fix 9: Adapter contracts, ITAD low currency, NEXARDA voucherTerms & SDB edition/DRM', () => {
  const originalFetch = global.fetch;
  const origItadKey = config.itadApiKey;

  beforeEach(() => {
    circuitBreakers.resetAll();
    nexardaAdapter.clearCache();
    nexardaAdapter.clearQueue();
    superDuperBundleAdapter.clearQueue();
    exchangeRateService.resetRates();
    resetDatabase();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    config.itadApiKey = origItadKey;
    exchangeRateService.resetRates();
    vi.restoreAllMocks();
  });

  it('ITAD uses lowObj.price.currency when converting historicalLowEur', async () => {
    config.itadApiKey = 'test-key';
    exchangeRateService.setRate('USD', 0.90);
    gameRepo.upsert({ steamAppId: 909001, title: 'ITAD Currency Game', basePriceEur: 39.99, itadId: '00000000-0000-0000-0000-000000000001' });

    global.fetch = async () => new Response(JSON.stringify({
      prices: [{
        id: '00000000-0000-0000-0000-000000000001',
        current: { price: { amount: 20, currency: 'EUR' }, regular: { amount: 40, currency: 'EUR' }, shop: { name: 'Steam' }, drm: ['Steam'] },
        lowest: { price: { amount: 10, currency: 'USD' }, shop: { name: 'Steam' }, timestamp: '2025-01-01T00:00:00Z' },
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const offers = await itadAdapter.fetchPricesForGame(909001, 'ITAD Currency Game', '00000000-0000-0000-0000-000000000001');
    expect(offers).toHaveLength(1);
    expect(offers[0].historicalLowEur).toBe(9.0);
  });

  it('NEXARDA preserves voucherTerms and accepts itadId slot before releaseDate', async () => {
    gameRepo.upsert({ steamAppId: 909002, title: 'Voucher Terms Game', basePriceEur: 29.99 });
    gameRepo.updateNexardaId(909002, 777);

    global.fetch = async () => new Response(JSON.stringify({
      success: true,
      code: 'game_prices_found',
      info: { id: 777, name: 'Voucher Terms Game', slug: 'voucher-terms-game' },
      prices: {
        currency: 'EUR',
        list: [{
          url: 'https://www.eneba.com/voucher-game',
          store: { name: 'Eneba', type: 'Marketplace', official: false },
          edition: 'Standard Edition',
          region: 'Global',
          platform: 'Steam',
          available: true,
          price: 12.0,
          coupon: { available: true, discount: 10, code: 'AKS10', price_without: 13.33, terms: 'Min order €15' },
        }],
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const offers = await nexardaAdapter.fetchPricesForGame(909002, 'Voucher Terms Game', undefined, '2024-01-01');
    expect(offers).toHaveLength(1);
    expect(offers[0].voucherCode).toBe('AKS10');
    expect(offers[0].voucherTerms).toBe('Min order €15');

    // Verify voucherTerms round-trips through offerRepo without DB schema changes
    const game = gameRepo.getBySteamAppId(909002)!;
    const merchant = merchantRepo.getOrCreate('eneba_f9', 'Eneba', false, 'https://www.eneba.com');
    const saved = offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: merchant.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 12.0,
      voucherCode: offers[0].voucherCode,
      voucherTerms: offers[0].voucherTerms,
      dealUrl: offers[0].dealUrl,
      sourceCode: 'nexarda',
    });
    expect(saved.voucherTerms).toBe('Min order €15');
    expect(offerRepo.getOffersForGame(game.id)[0].voucherTerms).toBe('Min order €15');
  });

  it('SuperDuperBundle passes gameTitle for edition detection and marks missing DRM as unknown', async () => {
    global.fetch = async () => new Response(JSON.stringify({
      api: 'v1',
      results: [{
        id: 'sdb-1',
        name: 'Example Game Deluxe Edition',
        steam_app_id: 909003,
        url: 'https://superduperbundle.com/game/sdb-1/',
        currency: 'EUR',
        offers: [{
          store: 'fanatical',
          store_name: 'Fanatical',
          store_type: 'official',
          price: 25.0,
          drm: null,
          region: 'Global',
        }],
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const offers = await superDuperBundleAdapter.fetchPricesForGame(909003, 'Example Game Deluxe Edition');
    expect(offers).toHaveLength(1);
    expect(offers[0].editionKey).toBe('deluxe');
    expect(offers[0].activationPlatform).toBe('unknown');
  });
});
