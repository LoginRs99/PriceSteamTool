import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { itadAdapter } from '../../src/server/sources/itad.js';
import { config } from '../../src/server/config/index.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';

describe('Fix 12: ITAD overview/v2 uses 200-ID chunks and explicit vouchers param', () => {
  const originalFetch = global.fetch;
  const origKey = config.itadApiKey;
  const origInterval = (itadAdapter as any).queue.minIntervalMs;
  const origJitter = (itadAdapter as any).queue.jitterMs;

  beforeEach(() => {
    config.itadApiKey = 'test-key';
    circuitBreakers.resetAll();
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = 0;
    (itadAdapter as any).queue.jitterMs = 0;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    config.itadApiKey = origKey;
    (itadAdapter as any).queue.reset();
    (itadAdapter as any).queue.minIntervalMs = origInterval;
    (itadAdapter as any).queue.jitterMs = origJitter;
    circuitBreakers.resetAll();
    vi.restoreAllMocks();
  });

  it('batches 200 ITAD UUIDs into 1 POST request with explicit vouchers=true', async () => {
    const requests: { url: string; bodyLen: number }[] = [];
    global.fetch = async (url: any, init: any) => {
      const body = init?.body ? JSON.parse(String(init.body)) : [];
      requests.push({ url: String(url), bodyLen: body.length });
      return new Response(JSON.stringify({ prices: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const games = Array.from({ length: 205 }, (_, i) => ({
      steamAppId: 100000 + i,
      title: `Game ${i}`,
      itadId: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
    }));

    await itadAdapter.fetchBatchPrices(games);
    expect(requests).toHaveLength(2);
    expect(requests[0].bodyLen).toBe(200);
    expect(requests[1].bodyLen).toBe(5);
    expect(requests[0].url).toContain('country=HU');
    expect(requests[0].url).toContain('vouchers=true');
  });
});
