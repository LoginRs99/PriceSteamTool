import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo, backfillDealScoreStats } from '../../src/server/db/index.js';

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

describe('Fix 2: ATL overwrite & anomaly protection', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('prevents unconfirmed aggregator/keyshop ATL from overwriting a confirmed official ATL', () => {
    const game = gameRepo.upsert({ steamAppId: 902001, title: 'Confirmed ATL Game', basePriceEur: 59.99 });
    gameRepo.updateHistoricalLow(game.id, 19.99, '2026-01-01T00:00:00.000Z', 'Steam Store', { isConfirmed: true });

    // Unconfirmed aggregator tries to lower it
    gameRepo.updateHistoricalLow(game.id, 9.99, '2026-02-01T00:00:00.000Z', 'ITAD (Fanatical)');
    // Unconfirmed keyshop tries to lower it
    gameRepo.updateHistoricalLow(game.id, 5.99, '2026-02-02T00:00:00.000Z', 'kinguin');

    const row = gameRepo.getById(game.id)!;
    expect(row.historicalLowEur).toBe(19.99);
    expect(row.atlIsConfirmed).toBe(true);
    expect(row.historicalLowSource).toBe('Steam Store');
  });

  it('ignores sub-0.05 EUR corrupted ATL artifacts', () => {
    const game = gameRepo.upsert({ steamAppId: 902002, title: 'Artifact Guard Game', basePriceEur: 29.99 });
    gameRepo.updateHistoricalLow(game.id, 0.01, '2026-01-01T00:00:00.000Z', 'Steam Store');
    expect(gameRepo.getById(game.id)!.historicalLowEur).toBeUndefined();
  });

  it('startup backfillDealScoreStats does not let single-source keyshop overwrite ATL', () => {
    const game = gameRepo.upsert({ steamAppId: 902003, title: 'Startup Backfill Game', basePriceEur: 49.99 });
    gameRepo.updateHistoricalLow(game.id, 19.99, '2026-01-01T00:00:00.000Z', 'Steam Store', { isConfirmed: true });

    const keyshop = merchantRepo.getOrCreate('eneba_bf', 'Eneba', false, 'https://eneba.com');
    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: keyshop.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 12.99,
      dealUrl: 'https://eneba.com/test',
      sourceCode: 'nexarda',
      editionKey: 'standard',
      activationPlatform: 'steam',
    });

    // Clear stats timestamp so backfillDealScoreStats runs on this game
    getDb().prepare(`UPDATE games SET deal_score_stats_updated_at = NULL WHERE id = ?`).run(game.id);
    backfillDealScoreStats();

    const row = gameRepo.getById(game.id)!;
    expect(row.historicalLowEur).toBe(19.99);
    expect(row.atlIsConfirmed).toBe(true);
  });
});
