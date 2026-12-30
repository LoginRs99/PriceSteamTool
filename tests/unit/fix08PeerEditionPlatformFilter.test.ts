import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo, isCompatiblePeerOffer } from '../../src/server/db/index.js';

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

describe('Fix 8: Peer offer filtering by edition_key and activation_platform', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('rejects peers with mismatched edition_key or activation_platform', () => {
    const target = {
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      editionKey: 'standard',
      activationPlatform: 'steam',
      priceEur: 10,
    };

    expect(isCompatiblePeerOffer(target, {
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      editionKey: 'deluxe',
      activationPlatform: 'steam',
      priceEur: 25,
    })).toBe(false);

    expect(isCompatiblePeerOffer(target, {
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      editionKey: 'standard',
      activationPlatform: 'epic',
      priceEur: 10,
    })).toBe(false);

    expect(isCompatiblePeerOffer(target, {
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      editionKey: 'standard',
      activationPlatform: 'steam',
      priceEur: 10,
    })).toBe(true);
  });

  it('does not let deluxe/non-steam peers corroborate or falsely trigger outliers on standard Steam offer', () => {
    const game = gameRepo.upsert({ steamAppId: 908001, title: 'Edition Peer Isolation', basePriceEur: 29.99 });
    const merchantA = merchantRepo.getOrCreate('merchant_a_f8', 'StoreA', false, 'https://a.example');
    const merchantB = merchantRepo.getOrCreate('merchant_b_f8', 'StoreB', false, 'https://b.example');
    const merchantC = merchantRepo.getOrCreate('merchant_c_f8', 'StoreC', false, 'https://c.example');

    // Two deluxe Steam offers at 39.99 (high price)
    offerRepo.upsertOffer({
      gameId: game.id, merchantId: merchantA.id, productType: 'STEAM_KEY', regionType: 'GLOBAL',
      priceEur: 39.99, dealUrl: 'https://a.example/deluxe', sourceCode: 'nexarda',
      editionKey: 'deluxe', editionName: 'Deluxe Edition', activationPlatform: 'steam',
    });
    offerRepo.upsertOffer({
      gameId: game.id, merchantId: merchantB.id, productType: 'STEAM_KEY', regionType: 'GLOBAL',
      priceEur: 39.99, dealUrl: 'https://b.example/deluxe', sourceCode: 'nexarda',
      editionKey: 'deluxe', editionName: 'Deluxe Edition', activationPlatform: 'steam',
    });

    // Standard Steam offer at 14.99 (50% off €29.99 MSRP) should NOT be flagged as MARKET_OUTLIER vs deluxe peers
    const std = offerRepo.upsertOffer({
      gameId: game.id, merchantId: merchantC.id, productType: 'STEAM_KEY', regionType: 'GLOBAL',
      priceEur: 14.99, dealUrl: 'https://c.example/std', sourceCode: 'nexarda',
      editionKey: 'standard', editionName: 'Standard Edition', activationPlatform: 'steam',
    });

    expect(std.isLikelyPricingError).toBe(false);
  });
});
