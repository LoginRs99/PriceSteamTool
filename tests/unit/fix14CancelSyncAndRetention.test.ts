import { describe, it, expect, vi, afterEach } from 'vitest';
import { syncOrchestrator } from '../../src/server/sync/orchestrator.js';
import { nexardaAdapter } from '../../src/server/sources/nexarda.js';
import { superDuperBundleAdapter } from '../../src/server/sources/superduperbundle.js';
import { config } from '../../src/server/config/index.js';

describe('Fix 14: cancelSync clears all active queues and retention fallback matches config default', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clears nexarda and superduperbundle queues on cancelSync', () => {
    const nexSpy = vi.spyOn(nexardaAdapter, 'clearQueue');
    const sdbSpy = vi.spyOn(superDuperBundleAdapter, 'clearQueue');

    syncOrchestrator.cancelSync();

    expect(nexSpy).toHaveBeenCalledTimes(1);
    expect(sdbSpy).toHaveBeenCalledTimes(1);
  });

  it('config default historyRetentionDays is 365', () => {
    expect(config.historyRetentionDays).toBe(365);
  });
});
