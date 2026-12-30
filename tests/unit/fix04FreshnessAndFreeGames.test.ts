import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo, profileRepo, prepareStmt } from '../../src/server/db/index.js';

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

describe('Fix 4: Unified 72h freshness window, platform tie-break, and free-game best-deal guard', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('never crowns a paid offer as is_best_deal for an is_free=1 game (single or bulk recompute)', () => {
    const freeGame = gameRepo.upsert({ steamAppId: 904001, title: 'Aniimo Free Test', isFree: true, basePriceEur: 0 });
    const store = merchantRepo.getOrCreate('ggdeals_retail_f4', 'GG.deals (Official)', true, 'https://gg.deals');

    offerRepo.upsertOffer({
      gameId: freeGame.id,
      merchantId: store.id,
      productType: 'STEAM_KEY',
      regionType: 'EU',
      priceEur: 9.99,
      dealUrl: 'https://gg.deals/aniimo',
      sourceCode: 'ggdeals',
    });

    const afterSingle = offerRepo.getOffersForGame(freeGame.id);
    expect(afterSingle.some(o => o.isBestDeal)).toBe(false);

    // Force-set is_best_deal=1 and ensure bulk recompute clears it
    prepareStmt(`UPDATE offers SET is_best_deal = 1 WHERE game_id = ?`).run(freeGame.id);
    offerRepo.recomputeAllBestDeals();
    expect(offerRepo.getOffersForGame(freeGame.id).some(o => o.isBestDeal)).toBe(false);
  });

  it('prefers fresh (<=72h) offer over stale (>72h, <168h) cheaper offer in getBestDeals', () => {
    const profile = profileRepo.create('Test', '76561198000000001');
    const game = gameRepo.upsert({ steamAppId: 904002, title: 'Freshness Window Test', basePriceEur: 39.99 });
    gameRepo.syncWishlistEntries(profile.id, [{ steamAppId: 904002, title: 'Freshness Window Test', priority: 1, basePriceEur: 39.99 }]);

    const storeA = merchantRepo.getOrCreate('store_a_f4', 'Fanatical', true, 'https://fanatical.com');
    const storeB = merchantRepo.getOrCreate('store_b_f4', 'Steam Store', true, 'https://store.steampowered.com');

    // Offer A is cheaper (10.00) but 5 days (120h) old -> stale (>72h)
    const oldOffer = offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: storeA.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 10.00,
      originalPriceEur: 39.99,
      dealUrl: 'https://fanatical.com/stale',
      sourceCode: 'itad',
      activationPlatform: 'steam',
    });
    const fiveDaysAgo = new Date(Date.now() - 120 * 3600 * 1000).toISOString();
    prepareStmt(`UPDATE offers SET last_observed_at = ?, fetched_at = ? WHERE id = ?`).run(fiveDaysAgo, fiveDaysAgo, oldOffer.id);

    // Offer B is pricier (15.00) but observed now -> fresh (<=72h)
    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: storeB.id,
      productType: 'DIRECT_PURCHASE',
      regionType: 'GLOBAL',
      priceEur: 15.00,
      originalPriceEur: 39.99,
      dealUrl: 'https://store.steampowered.com/app/904002',
      sourceCode: 'steam',
      activationPlatform: 'steam',
    });

    const deals = gameRepo.getBestDeals(profile.id, 10, { merchantType: 'official', minTier: '' });
    const match = deals.find(g => g.steamAppId === 904002);
    expect(match).toBeDefined();
    expect(match!.bestPriceEur).toBe(15.00);
    expect(match!.bestMerchantName).toBe('Steam Store');
  });

  it('prefers steam activation_platform over non-steam in bulk recompute when price ties', () => {
    const game = gameRepo.upsert({ steamAppId: 904003, title: 'Platform Tie-Break Bulk Test', basePriceEur: 29.99 });
    const store = merchantRepo.getOrCreate('shared_store_f4', 'StoreX', true, 'https://example.com');

    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: store.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 9.99,
      dealUrl: 'https://example.com/unknown',
      sourceCode: 'superduperbundle',
      activationPlatform: 'unknown',
    });
    offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: store.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 9.99,
      dealUrl: 'https://example.com/steam',
      sourceCode: 'itad',
      activationPlatform: 'steam',
    });

    offerRepo.recomputeAllBestDeals();
    const winner = offerRepo.getOffersForGame(game.id).find(o => o.isBestDeal);
    expect(winner?.activationPlatform).toBe('steam');
  });
});
