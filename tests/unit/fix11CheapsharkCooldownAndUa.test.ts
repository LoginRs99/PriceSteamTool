import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cheapsharkAdapter } from '../../src/server/sources/cheapshark.js';
import { safeFetchJson } from '../../src/server/sources/base.js';
import { circuitBreakers } from '../../src/server/sync/circuitBreaker.js';

describe('Fix 11: CheapShark shared cooldown during inline 429 retry & configurable User-Agent', () => {
  const originalFetch = global.fetch;
  const originalUa = process.env.USER_AGENT;
  const origInterval = (cheapsharkAdapter as any).queue.minIntervalMs;
  const origJitter = (cheapsharkAdapter as any).queue.jitterMs;

  beforeEach(() => {
    circuitBreakers.resetAll();
    (cheapsharkAdapter as any).queue.reset();
    (cheapsharkAdapter as any).queue.minIntervalMs = 0;
    (cheapsharkAdapter as any).queue.jitterMs = 0;
    (cheapsharkAdapter as any).storesMap.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    (cheapsharkAdapter as any).queue.reset();
    (cheapsharkAdapter as any).queue.minIntervalMs = origInterval;
    (cheapsharkAdapter as any).queue.jitterMs = origJitter;
    (cheapsharkAdapter as any).storesMap.clear();
    if (originalUa === undefined) delete process.env.USER_AGENT;
    else process.env.USER_AGENT = originalUa;
    circuitBreakers.resetAll();
    vi.restoreAllMocks();
  });

  it('sets shared circuit breaker cooldown before sleeping on inline 429 retry', async () => {
    const cooldownSpy = vi.spyOn(circuitBreakers, 'setCooldown');
    const clearSpy = vi.spyOn(circuitBreakers, 'clearCooldown');
    let dealsCalls = 0;

    global.fetch = async (url: any) => {
      const urlStr = String(url);
      if (urlStr.includes('/stores')) {
        return new Response(JSON.stringify([{ storeID: '1', storeName: 'Steam', isActive: 1 }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      dealsCalls++;
      if (dealsCalls === 1) {
        return new Response(JSON.stringify({ message: 'Too Many Requests' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '2' },
        });
      }
      return new Response(JSON.stringify([{
        steamAppID: '10',
        storeID: '1',
        dealID: 'deal_ok',
        salePrice: '4.99',
        normalPrice: '9.99',
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const res = await cheapsharkAdapter.fetchBatchPrices([{ steamAppId: 10, title: 'CS' }]);
    expect(dealsCalls).toBe(2);
    expect(res.get(10)?.length).toBe(1);
    expect(cooldownSpy).toHaveBeenCalledWith('cheapshark', 2000);
    expect(clearSpy).toHaveBeenCalledWith('cheapshark');
  });

  it('sends configurable USER_AGENT header in safeFetchJson', async () => {
    process.env.USER_AGENT = 'Pricetool-Custom/2.12 (me@example.com)';
    let seenUa = '';
    global.fetch = async (_url: any, init: any) => {
      seenUa = new Headers(init?.headers).get('user-agent') || '';
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    await safeFetchJson('https://example.com/api');
    expect(seenUa).toBe('Pricetool-Custom/2.12 (me@example.com)');
  });
});
