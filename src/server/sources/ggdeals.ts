import { normalizeEdition } from '../domain/edition.js';
import { normalizeActivationPlatform } from '../domain/platform.js';
import { config } from '../config/index.js';
import { safeFetchJson, type PriceSourceAdapter, type NormalizedSourceOffer } from './base.js';
import { PacedSourceQueue } from '../sync/rateLimiter.js';
import { circuitBreakers } from '../sync/circuitBreaker.js';
import { gameRepo } from '../db/index.js';
import { convertToEur } from '../domain/normalizer.js';
import { detectPricingError, detectSourceFamilyConflict } from '../domain/pricingError/detector.js';

export interface GGDealsPriceData {
  title: string;
  url: string;
  prices: {
    currentRetail: string | null;
    currentKeyshops: string | null;
    historicalRetail: string | null;
    historicalKeyshops: string | null;
    currency: string;
  };
}

export class GGDealsSourceAdapter implements PriceSourceAdapter {
  public readonly code = 'ggdeals' as const;
  public readonly name = 'GG.deals';
  public readonly supportsBatch = true;
  private queue = new PacedSourceQueue('ggdeals', config.delays.ggdeals, 300);
  private isCancelled = false;

  public isEnabled(): boolean {
    return Boolean(config.ggdealsApiKey);
  }

  public async fetchPricesForGame(
    steamAppId: number, 
    gameTitle: string
  ): Promise<NormalizedSourceOffer[]> {
    if (!config.ggdealsApiKey) return [];
    const batchMap = await this.fetchBatchPrices([{ steamAppId, title: gameTitle }]);
    return batchMap.get(steamAppId) || [];
  }

  /**
   * Fetches prices for up to 100 Steam App IDs per batch request
   */
  public async fetchBatchPrices(
    games: { steamAppId: number; title: string; itadId?: string }[]
  ): Promise<Map<number, NormalizedSourceOffer[]>> {
    const resultMap = new Map<number, NormalizedSourceOffer[]>();
    if (!config.ggdealsApiKey || games.length === 0) return resultMap;

    this.isCancelled = false;
    const chunkSize = 100;
    for (let i = 0; i < games.length; i += chunkSize) {
      if (this.isCancelled) break;
      if (circuitBreakers.isCoolingDown('ggdeals')) {
        const remainingMs = Math.max(0, (circuitBreakers.getCooldownUntil('ggdeals') ?? Date.now()) - Date.now());
        if (remainingMs > 0) {
          // Check cancellation every 1s slice to avoid blocking on cancel
          const endAt = Date.now() + remainingMs;
          while (Date.now() < endAt && !this.isCancelled) {
            await new Promise(r => setTimeout(r, Math.min(1000, endAt - Date.now())));
          }
        }
      }
      if (this.isCancelled) break;
      const chunk = games.slice(i, i + chunkSize);
      const appIds = chunk.map(g => g.steamAppId);
      
      const chunkResult = await this.queryAppIdsBatch(appIds);
      for (const [appId, offers] of chunkResult.entries()) {
        resultMap.set(appId, offers);
      }

      // Respect GG.deals API limit (100 records per minute) via shared circuit cooldown
      if (!this.isCancelled && i + chunkSize < games.length) {
        const pauseMs = config.ggdealsChunkPauseMs || 60000;
        circuitBreakers.setCooldown('ggdeals', pauseMs);
      }
    }

    return resultMap;
  }

  private async queryAppIdsBatch(appIds: number[]): Promise<Map<number, NormalizedSourceOffer[]>> {
    return this.queue.enqueue(async () => {
      const resultMap = new Map<number, NormalizedSourceOffer[]>();
      if (appIds.length === 0) return resultMap;

      const region = config.preferredCountry.toLowerCase() === 'hu' ? 'eu' : config.preferredCountry.toLowerCase();
      const url = `https://api.gg.deals/v1/prices/by-steam-app-id/?ids=${appIds.join(',')}&key=${config.ggdealsApiKey}&region=${region}`;

      try {
        const response: any = await safeFetchJson(url);
        if (!response?.success || !response?.data) {
          return resultMap;
        }

        for (const [appIdStr, item] of Object.entries(response.data)) {
          const appId = parseInt(appIdStr, 10);
          if (!item || typeof item !== 'object') continue;

          const data = item as GGDealsPriceData;
          const editionNorm = normalizeEdition(null, data.title || data.url, 'ggdeals');
          const platformNorm = normalizeActivationPlatform(null, null, null, 'ggdeals');
          const offers: NormalizedSourceOffer[] = [];
          const game = gameRepo.getBySteamAppId(appId);

          const curr = data.prices.currency || 'EUR';

          // 1. Check historical retail low
          if (data.prices.historicalRetail) {
            const rawHistRetail = parseFloat(data.prices.historicalRetail);
            if (!isNaN(rawHistRetail) && rawHistRetail > 0 && game) {
              const histRetail = convertToEur(rawHistRetail, curr);
              if (histRetail > 0.05) {
                const evalRes = detectPricingError({
                  priceEur: histRetail,
                  steamBasePriceEur: game.basePriceEur,
                  confirmedAtlEur: game.historicalLowEur,
                  atlIsConfirmed: game.atlIsConfirmed,
                  typicalSaleMedianEur: game.typicalSaleMedianEur,
                  isOfficialMerchant: false
                });
                if (!evalRes.isLikelyPricingError) {
                  gameRepo.updateHistoricalLow(game.id, histRetail, new Date().toISOString(), 'GG.deals (Official)');
                }
              }
            }
          }

          // 2. Add current retail price if available
          if (data.prices.currentRetail) {
            const rawPrice = parseFloat(data.prices.currentRetail);
            if (!isNaN(rawPrice) && rawPrice > 0) {
              const priceEur = convertToEur(rawPrice, curr);
              const histRetailEur = data.prices.historicalRetail ? convertToEur(parseFloat(data.prices.historicalRetail), curr) : undefined;
              offers.push({
                merchantCode: 'ggdeals_retail',
                merchantName: 'GG.deals (Official)',
                isOfficial: true,
                productTypeRaw: 'STEAM_KEY',
                regionRaw: 'EU',
                priceEur,
                rawPrice,
                rawCurrency: curr,
                dealUrl: data.url || `https://gg.deals/game/${appId}/`,
                historicalLowEur: histRetailEur,
                editionName: editionNorm.editionName,
                editionKey: editionNorm.editionKey,
                identityConfidence: editionNorm.identityConfidence,
                activationPlatform: platformNorm.platform,
                rawPayload: data
              });
            }
          }

          // 3. Add current keyshop price if available
          if (data.prices.currentKeyshops) {
            const rawKeyshopPrice = parseFloat(data.prices.currentKeyshops);
            if (!isNaN(rawKeyshopPrice) && rawKeyshopPrice > 0) {
              const priceEur = convertToEur(rawKeyshopPrice, curr);
              const histKeyshopEur = data.prices.historicalKeyshops ? convertToEur(parseFloat(data.prices.historicalKeyshops), curr) : undefined;
              offers.push({
                merchantCode: 'ggdeals_keyshops',
                merchantName: 'GG.deals (Keyshops)',
                isOfficial: false,
                productTypeRaw: 'STEAM_KEY',
                regionRaw: 'GLOBAL',
                priceEur,
                rawPrice: rawKeyshopPrice,
                rawCurrency: curr,
                dealUrl: data.url || `https://gg.deals/game/${appId}/`,
                historicalLowEur: histKeyshopEur,
                editionName: editionNorm.editionName,
                editionKey: editionNorm.editionKey,
                identityConfidence: editionNorm.identityConfidence,
                activationPlatform: platformNorm.platform,
                rawPayload: data
              });
            }
          }

          // v2.4.0 (ADR-1): check internal consistency between GG.deals' own
          // Official/Keyshops sub-categories — both prices are in scope right
          // here, which is the only place this comparison can be made cheaply.
          const retailOffer = offers.find(o => o.merchantCode === 'ggdeals_retail');
          const keyshopsOffer = offers.find(o => o.merchantCode === 'ggdeals_keyshops');
          if (retailOffer && keyshopsOffer) {
            const conflict = detectSourceFamilyConflict([
              { subCategory: 'official', priceEur: retailOffer.priceEur },
              { subCategory: 'keyshops', priceEur: keyshopsOffer.priceEur }
            ]);
            if (conflict) {
              // Only flag the cheaper keyshop offer as having a potential conflict, never the official retail offer
              keyshopsOffer.sourceFamilyConflict = conflict;
            }
          }

          if (offers.length > 0) {
            resultMap.set(appId, offers);
          }
        }
      } catch (err: any) {
        if (err?.status === 404 || err?.status === 401) {
          return resultMap;
        }
        throw err;
      }

      return resultMap;
    });
  }

  public clearQueue(): void {
    this.isCancelled = true;
    this.queue.clear();
  }
}

export const ggdealsAdapter = new GGDealsSourceAdapter();
