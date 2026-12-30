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

describe('Step D1: Wishlist accuracy, freshness, voucher, region & DLC filters', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('filters by verifiedOnly, hideStale, voucherFreeOnly, regionType, and dlcOnly', () => {
    const profile = profileRepo.create('FilterTest', '76561198000000020');
    const steam = merchantRepo.getOrCreate('steam_f', 'Steam', true, 'https://store.steampowered.com');
    const eneba = merchantRepo.getOrCreate('eneba_f', 'Eneba', false, 'https://www.eneba.com');

    // 1. Clean fresh global Steam base game
    const gClean = gameRepo.upsert({ steamAppId: 920001, title: 'Clean Global Game', basePriceEur: 29.99, isDlc: false });
    // 2. Stale EU keyshop game with voucher
    const gStaleVoucher = gameRepo.upsert({ steamAppId: 920002, title: 'Stale Voucher EU', basePriceEur: 29.99, isDlc: false });
    // 3. Ambiguous / non-Steam HU DLC
    const gHuDlc = gameRepo.upsert({ steamAppId: 920003, title: 'HU Ambiguous DLC', basePriceEur: 14.99, isDlc: true });

    gameRepo.syncWishlistEntries(profile.id, [
      { steamAppId: 920001, title: 'Clean Global Game', priority: 1, basePriceEur: 29.99 },
      { steamAppId: 920002, title: 'Stale Voucher EU', priority: 2, basePriceEur: 29.99 },
      { steamAppId: 920003, title: 'HU Ambiguous DLC', priority: 3, basePriceEur: 14.99 },
    ]);

    offerRepo.upsertOffer({
      gameId: gClean.id,
      merchantId: steam.id,
      productType: 'DIRECT_PURCHASE',
      regionType: 'GLOBAL',
      priceEur: 19.99,
      originalPriceEur: 29.99,
      dealUrl: 'https://store.steampowered.com/app/920001',
      sourceCode: 'steam',
      activationPlatform: 'steam',
      identityConfidence: 'CONFIDENT',
    });

    const staleOffer = offerRepo.upsertOffer({
      gameId: gStaleVoucher.id,
      merchantId: eneba.id,
      productType: 'STEAM_KEY',
      regionType: 'EU',
      priceEur: 12.99,
      originalPriceEur: 29.99,
      voucherCode: 'SAVE5',
      dealUrl: 'https://www.eneba.com/920002',
      sourceCode: 'nexarda',
      activationPlatform: 'steam',
      identityConfidence: 'CONFIDENT',
    });
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString();
    prepareStmt(`UPDATE offers SET last_observed_at = ?, fetched_at = ? WHERE id = ?`).run(fiveDaysAgo, fiveDaysAgo, staleOffer.id);

    offerRepo.upsertOffer({
      gameId: gHuDlc.id,
      merchantId: eneba.id,
      productType: 'STEAM_KEY',
      regionType: 'HU',
      priceEur: 7.99,
      originalPriceEur: 14.99,
      dealUrl: 'https://www.eneba.com/920003',
      sourceCode: 'nexarda',
      activationPlatform: 'epic',
      identityConfidence: 'AMBIGUOUS',
    });

    // verifiedOnly excludes ambiguous / non-steam offer
    const verified = gameRepo.getWishlistGames(profile.id, { verifiedOnly: true });
    expect(verified.games.map(g => g.steamAppId).sort()).toEqual([920001, 920002]);

    // hideStale excludes 5-day-old offer
    const fresh = gameRepo.getWishlistGames(profile.id, { hideStale: true });
    expect(fresh.games.map(g => g.steamAppId).sort()).toEqual([920001, 920003]);

    // voucherFreeOnly excludes voucher-gated offer
    const noVoucher = gameRepo.getWishlistGames(profile.id, { voucherFreeOnly: true });
    expect(noVoucher.games.map(g => g.steamAppId).sort()).toEqual([920001, 920003]);

    // regionType: HU matches only HU
    const hu = gameRepo.getWishlistGames(profile.id, { regionType: 'HU' });
    expect(hu.games.map(g => g.steamAppId)).toEqual([920003]);

    // regionType: EU matches HU + EU
    const eu = gameRepo.getWishlistGames(profile.id, { regionType: 'EU' });
    expect(eu.games.map(g => g.steamAppId).sort()).toEqual([920002, 920003]);

    // regionType: GLOBAL matches only GLOBAL
    const globalOnly = gameRepo.getWishlistGames(profile.id, { regionType: 'GLOBAL' });
    expect(globalOnly.games.map(g => g.steamAppId)).toEqual([920001]);

    // dlcOnly matches only DLC
    const dlcOnly = gameRepo.getWishlistGames(profile.id, { dlcOnly: true });
    expect(dlcOnly.games.map(g => g.steamAppId)).toEqual([920003]);
  });
});
