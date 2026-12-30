import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { steamAdapter } from '../../src/server/sources/steam.js';
import { config } from '../../src/server/config/index.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';

describe('Fix 10: Steam adapter passes preferred country (HU) on wishlistdata and tags direct store region', () => {
  const originalFetch = global.fetch;
  const origInterval = (steamAdapter as any).queue.minIntervalMs;
  const origJitter = (steamAdapter as any).queue.jitterMs;
  const origPageDelay = steamAdapter.pageDelayFloorMs;

  beforeEach(() => {
    circuitBreakers.resetAll();
    (steamAdapter as any).queue.reset();
    (steamAdapter as any).queue.minIntervalMs = 0;
    (steamAdapter as any).queue.jitterMs = 0;
    steamAdapter.pageDelayFloorMs = 0;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    (steamAdapter as any).queue.reset();
    (steamAdapter as any).queue.minIntervalMs = origInterval;
    (steamAdapter as any).queue.jitterMs = origJitter;
    steamAdapter.pageDelayFloorMs = origPageDelay;
    circuitBreakers.resetAll();
    vi.restoreAllMocks();
  });

  it('appends cc=hu to wishlistdata URL', async () => {
    const requestedUrls: string[] = [];
    global.fetch = async (url: any) => {
      requestedUrls.push(String(url));
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    await steamAdapter.fetchWishlist('76561198000000001');
    expect(requestedUrls.some(u => u.includes(`wishlistdata/?p=0&cc=${config.preferredCountry.toLowerCase()}`))).toBe(true);
  });

  it('tags direct Steam appdetails offer with preferred country region (HU)', async () => {
    global.fetch = async () => new Response(JSON.stringify({
      '1091500': {
        success: true,
        data: {
          name: 'Cyberpunk 2077',
          is_free: false,
          type: 'game',
          price_overview: { currency: 'EUR', initial: 5999, final: 2999, discount_percent: 50 },
        },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

    const offers = await steamAdapter.fetchPricesForGame(1091500);
    expect(offers).toHaveLength(1);
    expect(offers[0].regionRaw).toBe(config.preferredCountry.toUpperCase());
    expect(offers[0].priceEur).toBe(29.99);
  });
});
