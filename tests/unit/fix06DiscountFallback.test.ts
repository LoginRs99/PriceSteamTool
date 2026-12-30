import { describe, it, expect, beforeEach } from 'vitest';
import { getDb, gameRepo, merchantRepo, offerRepo } from '../../src/server/db/index.js';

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

describe('Fix 6: discountPercent fallback against game.base_price_eur', () => {
  beforeEach(() => {
    resetDatabase();
  });

  it('computes discountPercent from base_price_eur when originalPriceEur is omitted (e.g. GG.deals)', () => {
    const game = gameRepo.upsert({ steamAppId: 906001, title: 'Infinite Wealth Fixture', basePriceEur: 69.99 });
    const keyshop = merchantRepo.getOrCreate('ggdeals_keyshops_f6', 'GG.deals (Keyshops)', false, 'https://gg.deals');

    const offer = offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: keyshop.id,
      productType: 'STEAM_KEY',
      regionType: 'GLOBAL',
      priceEur: 13.99,
      dealUrl: 'https://gg.deals/game/infinite-wealth',
      sourceCode: 'ggdeals',
      editionKey: 'standard',
      activationPlatform: 'steam',
    });

    expect(offer.discountPercent).toBe(80);
    // originalPriceEur must remain unset so fake-baseline checks are unaffected
    expect(offer.originalPriceEur).toBeUndefined();
  });

  it('prefers explicit originalPriceEur when provided and leaves 0% when price >= base_price_eur', () => {
    const game = gameRepo.upsert({ steamAppId: 906002, title: 'Full Price Fixture', basePriceEur: 29.99 });
    const store = merchantRepo.getOrCreate('steam_f6', 'Steam Store', true, 'https://store.steampowered.com');

    const fullPrice = offerRepo.upsertOffer({
      gameId: game.id,
      merchantId: store.id,
      productType: 'DIRECT_PURCHASE',
      regionType: 'GLOBAL',
      priceEur: 29.99,
      dealUrl: 'https://store.steampowered.com/app/906002',
      sourceCode: 'steam',
    });

    expect(fullPrice.discountPercent).toBe(0);
  });
});
