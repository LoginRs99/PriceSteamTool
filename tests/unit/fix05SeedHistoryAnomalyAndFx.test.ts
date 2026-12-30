import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getDb, gameRepo, offerRepo, prepareStmt } from '../../src/server/db/index.js';
import { exchangeRateService } from '../../src/server/domain/exchangeRate.js';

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

describe('Fix 5: seedPriceHistoryForGame anomaly context, FX rate, platform & region', () => {
  beforeEach(() => {
    exchangeRateService.resetRates();
    resetDatabase();
  });

  afterEach(() => {
    exchangeRateService.resetRates();
  });

  it('flags implausibly low backfilled history points using confirmed ATL and stores actual FX & platform', () => {
    exchangeRateService.setRate('USD', 0.915);
    const game = gameRepo.upsert({ steamAppId: 905001, title: 'History Seed Test', basePriceEur: 29.99 });
    gameRepo.updateHistoricalLow(game.id, 14.99, '2025-06-01T00:00:00.000Z', 'Steam Store', { isConfirmed: true });

    offerRepo.seedPriceHistoryForGame(game.id, [
      {
        shopName: 'Kinguin',
        priceEur: 3.50, // implausibly below confirmed ATL 14.99
        rawPrice: 3.83,
        rawCurrency: 'USD',
        regularPriceEur: 29.99,
        discountPercent: 88,
        timestamp: '2025-07-01T00:00:00.000Z',
      },
      {
        shopName: 'GOG',
        priceEur: 14.99,
        rawPrice: 16.38,
        rawCurrency: 'USD',
        regularPriceEur: 29.99,
        discountPercent: 50,
        timestamp: '2025-08-01T00:00:00.000Z',
      },
    ]);

    const rows = prepareStmt(`SELECT * FROM price_history WHERE game_id = ? ORDER BY recorded_at ASC`).all(game.id) as any[];
    expect(rows).toHaveLength(2);

    // Implausibly low keyshop point flagged as pricing error, USD FX recorded
    expect(rows[0].is_pricing_error).toBe(1);
    expect(rows[0].price_event).toBe('PRICING_ERROR');
    expect(rows[0].fx_rate).toBe(0.915);
    expect(rows[0].region_type).toBe('GLOBAL');

    // Legitimate GOG point stays clean, records USD FX, and preserves gog platform
    expect(rows[1].is_pricing_error).toBe(0);
    expect(rows[1].fx_rate).toBe(0.915);
    expect(rows[1].activation_platform).toBe('gog');
  });
});
