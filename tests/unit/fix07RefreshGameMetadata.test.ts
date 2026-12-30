import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { getDb, gameRepo, prepareStmt } from '../../src/server/db/index.js';
import { syncOrchestrator } from '../../src/server/sync/orchestrator.js';
import { steamAdapter } from '../../src/server/sources/steam.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';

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

describe('Fix 7: refreshGame persists full Steam metadata', () => {
  beforeEach(() => {
    circuitBreakers.resetAll();
    resetDatabase();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists resolved title, isFree, isDlc, basePriceEur, releaseDate, and images on single-game refresh', async () => {
    const game = gameRepo.upsert({
      steamAppId: 907001,
      title: 'App 907001',
      isFree: false,
      isDlc: false,
    });

    vi.spyOn(steamAdapter, 'fetchPricesForGame').mockResolvedValue([
      {
        merchantCode: 'steam',
        merchantName: 'Steam Store',
        isOfficial: true,
        productTypeRaw: 'DIRECT_PURCHASE',
        regionRaw: 'GLOBAL',
        priceEur: 0,
        originalPriceEur: 0,
        rawPrice: 0,
        rawCurrency: 'EUR',
        dealUrl: 'https://store.steampowered.com/app/907001/',
        editionKey: 'standard',
        editionName: 'Standard Edition',
        identityConfidence: 'CONFIDENT',
        activationPlatform: 'steam',
        rawPayload: {
          steamAppId: 907001,
          title: 'Resolved Free Game',
          headerImage: 'https://cdn.example/header.jpg',
          capsuleImage: 'https://cdn.example/capsule.jpg',
          releaseDate: '12 May, 2025',
          isDlc: false,
          isFree: true,
          basePriceEur: 0,
          currentPriceEur: 0,
          discountPercent: 0,
          metacriticScore: 84,
          metacriticUrl: 'https://www.metacritic.com/game/resolved-free-game/',
        },
      },
    ]);

    await syncOrchestrator.refreshGame(game.id, { sources: ['steam'] });

    const updated = gameRepo.getById(game.id)!;
    const rawRow = prepareStmt(`SELECT base_price_eur FROM games WHERE id = ?`).get(game.id) as { base_price_eur: number | null };
    expect(updated.title).toBe('Resolved Free Game');
    expect(updated.isFree).toBe(true);
    expect(rawRow.base_price_eur).toBe(0);
    expect(updated.releaseDate).toBe('12 May, 2025');
    expect(updated.headerImage).toBe('https://cdn.example/header.jpg');
    expect(updated.metacriticScore).toBe(84);
  });
});
