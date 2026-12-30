import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, offerRepo } from '../../src/server/db/index.js';
import { syncOrchestrator } from '../../src/server/sync/orchestrator.js';
import type { NormalizedSourceOffer } from '../../src/server/sources/base.js';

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

describe('Fix 1: ingestOffer forwards activationPlatform', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('persists non-steam and unknown activationPlatform values instead of forcing steam', () => {
    const game = gameRepo.upsert({
      steamAppId: 901001,
      title: 'Platform Forward Test',
      basePriceEur: 29.99,
    });

    const unknownPlatformOffer: NormalizedSourceOffer = {
      merchantCode: 'eneba_test',
      merchantName: 'Eneba',
      isOfficial: false,
      productTypeRaw: 'STEAM_KEY',
      regionRaw: 'GLOBAL',
      priceEur: 14.99,
      rawPrice: 14.99,
      rawCurrency: 'EUR',
      dealUrl: 'https://www.eneba.com/test-game',
      editionKey: 'standard',
      editionName: 'Standard Edition',
      identityConfidence: 'CONFIDENT',
      activationPlatform: 'unknown',
    };

    const steamPlatformOffer: NormalizedSourceOffer = {
      ...unknownPlatformOffer,
      merchantCode: 'fanatical_test',
      merchantName: 'Fanatical',
      isOfficial: true,
      priceEur: 19.99,
      rawPrice: 19.99,
      dealUrl: 'https://www.fanatical.com/test-game',
      activationPlatform: 'steam',
    };

    const ingestedUnknown = (syncOrchestrator as any).ingestOffer(game.id, 'nexarda', unknownPlatformOffer);
    const ingestedSteam = (syncOrchestrator as any).ingestOffer(game.id, 'itad', steamPlatformOffer);

    expect(ingestedUnknown).toBeDefined();
    expect(ingestedSteam).toBeDefined();

    const offers = offerRepo.getOffersForGame(game.id);
    const eneba = offers.find(o => o.merchantName === 'Eneba');
    const fanatical = offers.find(o => o.merchantName === 'Fanatical');

    expect(eneba?.activationPlatform).toBe('unknown');
    expect(fanatical?.activationPlatform).toBe('steam');
  });
});
