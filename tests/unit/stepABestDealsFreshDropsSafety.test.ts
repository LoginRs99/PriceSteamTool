import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo, pricingErrorRepo, profileRepo, prepareStmt } from '../../src/server/db/index.js';
import { purgeCorruptedPricingErrors } from '../../src/server/db/cleanData.js';
import { calculateShoppingScore } from '../../src/server/domain/dealScore/calculator.js';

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

describe('Step A: Top Best Deals, Fresh Drops, and Data Safety improvements', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('penalizes stale and AMBIGUOUS offers in calculateShoppingScore', () => {
    const base = calculateShoppingScore({
      dealScore: 80,
      currentPriceEur: 10,
      basePriceEur: 40,
      confidenceScore: 80,
      isFresh: true,
      isAmbiguous: false,
    });
    const stale = calculateShoppingScore({
      dealScore: 80,
      currentPriceEur: 10,
      basePriceEur: 40,
      confidenceScore: 80,
      isFresh: false,
      isAmbiguous: false,
    });
    const ambiguous = calculateShoppingScore({
      dealScore: 80,
      currentPriceEur: 10,
      basePriceEur: 40,
      confidenceScore: 80,
      isFresh: true,
      isAmbiguous: true,
    });

    expect(stale).toBeLessThan(base);
    expect(ambiguous).toBeLessThan(base);
  });

  it('Fresh Drops excludes games whose current best offer is back to full price', () => {
    const profile = profileRepo.create('StepA', '76561198000000010');
    const game = gameRepo.upsert({ steamAppId: 910001, title: 'Ended Sale Game', basePriceEur: 39.99 });
    gameRepo.syncWishlistEntries(profile.id, [{ steamAppId: 910001, title: 'Ended Sale Game', priority: 1, basePriceEur: 39.99 }]);

    const store = merchantRepo.getOrCreate('steam_sa', 'Steam Store', true, 'https://store.steampowered.com');
    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: store.id,
      productType: 'DIRECT_PURCHASE',
      regionType: 'GLOBAL',
      priceEur: 39.99,
      originalPriceEur: 39.99,
      dealUrl: 'https://store.steampowered.com/app/910001',
      sourceCode: 'steam',
    });

    prepareStmt(`
      INSERT INTO price_history (id, game_id, merchant_id, source_code, price_eur, discount_percent, price_event, is_pricing_error, edition_key, identity_confidence, activation_platform, region_type, recorded_at)
      VALUES ('ph-ended-1', ?, ?, 'steam', 19.99, 50, 'MAJOR_DROP', 0, 'standard', 'CONFIDENT', 'steam', 'GLOBAL', ?)
    `).run(game.id, store.id, new Date().toISOString());

    const res = gameRepo.getWishlistGames(profile.id, { freshDropsDays: 3 });
    expect(res.games.some(g => g.steamAppId === 910001)).toBe(false);
  });

  it('purgeCorruptedPricingErrors does NOT let stale or Deluxe peer auto-resolve Standard glitch', () => {
    const game = gameRepo.upsert({ steamAppId: 910002, title: 'Safety Scope Game', basePriceEur: 49.99 });
    const kinguin = merchantRepo.getOrCreate('kinguin_sa', 'Kinguin', false, 'https://kinguin.net');
    const eneba = merchantRepo.getOrCreate('eneba_sa', 'Eneba', false, 'https://eneba.com');

    const glitchOffer = offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: kinguin.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 0.50,
      dealUrl: 'https://kinguin.net/glitch',
      sourceCode: 'nexarda',
      editionKey: 'standard',
      activationPlatform: 'steam',
    });
    pricingErrorRepo.record(game.id, glitchOffer.id, 'DECIMAL_SHIFT', 0.85, 'Sub-euro glitch', 0.50);

    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: eneba.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 0.60,
      dealUrl: 'https://eneba.com/deluxe',
      sourceCode: 'nexarda',
      editionKey: 'deluxe',
      editionName: 'Deluxe Edition',
      activationPlatform: 'steam',
    });

    purgeCorruptedPricingErrors();
    const active = pricingErrorRepo.list(true);
    expect(active.some(e => e.offerId === glitchOffer.id)).toBe(true);
  });
});
