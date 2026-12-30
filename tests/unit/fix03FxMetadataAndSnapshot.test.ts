import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { exchangeRateService } from '../../src/server/domain/exchangeRate.js';
import { getDb, gameRepo, merchantRepo, offerRepo, prepareStmt } from '../../src/server/db/index.js';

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

describe('Fix 3: FX rate metadata & snapshot accuracy', () => {
  beforeEach(() => {
    exchangeRateService.resetRates();
    resetDatabase();
  });

  afterEach(() => {
    exchangeRateService.resetRates();
  });

  it('reports fallback status accurately instead of fabricating a fresh timestamp', () => {
    expect(exchangeRateService.isUsingFallbackRates()).toBe(true);
    expect(exchangeRateService.getLastFetchedTimestamp()).toBeNull();
    expect(exchangeRateService.getRateAgeHours()).toBeNull();
  });

  it('stores the actual snapshot FX rate in price_history instead of rounded EUR/raw ratio', () => {
    // Use a precise non-rounding rate where 1.99 USD * 0.9173 = 1.825427 -> rounds to 1.83 EUR (ratio 0.9196)
    exchangeRateService.setRate('USD', 0.9173);

    const game = gameRepo.upsert({ steamAppId: 903001, title: 'FX Snapshot Game', basePriceEur: 9.99 });
    const merchant = merchantRepo.getOrCreate('fanatical_fx', 'Fanatical', true, 'https://fanatical.com');

    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: merchant.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: exchangeRateService.convertToEur(1.99, 'USD'),
      rawPrice: 1.99,
      rawCurrency: 'USD',
      dealUrl: 'https://fanatical.com/fx',
      sourceCode: 'cheapshark',
    });

    const row = prepareStmt(`SELECT fx_rate FROM price_history WHERE game_id = ? LIMIT 1`).get(game.id) as { fx_rate: number };
    expect(row.fx_rate).toBe(0.9173);
  });
});
