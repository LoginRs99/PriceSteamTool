import type { 
  Profile, 
  Game, 
  Offer, 
  PriceHistoryEntry, 
  SourceStatus, 
  SyncProgressUpdate, 
  WishlistFilterOptions, 
  WishlistStatistics, 
  PricingError,
  PricingError as Anomaly,
  SourceCode, 
  PriceIntelligenceResponse,
  DiscordSettings,
  Purchase,
  SavingsSummary
} from './types.js';

const API_BASE = '/api';

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let body: any;
    try {
      body = await res.json();
    } catch {
      body = {};
    }
    throw new Error(body?.error || `Request failed (HTTP ${res.status})`);
  }
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  const text = await res.text();
  return text ? (JSON.parse(text) as T) : (undefined as unknown as T);
}

export interface BestDealsParams {
  limit?: number;
  page?: number;
  merchantType?: 'all' | 'official' | 'keyshop';
  maxPrice?: number;
  search?: string;
  sort?: 'value' | 'deal_score' | 'savings' | 'discount' | 'price' | 'rating' | 'priority';
  minTier?: string;
}

export interface BestDealsResponse {
  deals: Game[];
  total: number;
  page: number;
  totalPages: number;
}

export interface GameSourceOverrideItem {
  gameId: string;
  sourceCode: SourceCode;
  externalId?: string;
  isDisabled: boolean;
  note?: string;
  updatedAt: string;
}

export interface NexardaCandidate {
  id: number;
  name: string;
  releaseYear: number | null;
  slug?: string;
}

export interface RefreshGameResult {
  success: boolean;
  game: Game;
  offers: Offer[];
  history: PriceHistoryEntry[];
  intelligence: PriceIntelligenceResponse | null;
  refreshedAt: string;
  sourcesChecked: SourceCode[];
  sourcesFailed: SourceCode[];
  sourcesSkipped: SourceCode[];
  circuitStates: Record<string, string>;
}

export const api = {
  // Profiles
  async getProfiles(): Promise<Profile[]> {
    return apiFetch<Profile[]>(`${API_BASE}/profiles`);
  },

  async createProfile(name: string, steamId: string, customUrl?: string, isFamily: boolean = false): Promise<Profile> {
    return apiFetch<Profile>(`${API_BASE}/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, steamId, customUrl, isFamily })
    });
  },

  async setActiveProfile(id: string): Promise<void> {
    await apiFetch<void>(`${API_BASE}/profiles/${id}/active`, { method: 'PUT' });
  },

  async toggleFamilyProfile(id: string, isFamily?: boolean): Promise<{ success: boolean; isFamily: boolean }> {
    return apiFetch<{ success: boolean; isFamily: boolean }>(`${API_BASE}/profiles/${id}/family`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFamily })
    });
  },

  async syncFamilyLibrary(id: string): Promise<{ success: boolean; gameCount: number }> {
    return apiFetch<{ success: boolean; gameCount: number }>(`${API_BASE}/profiles/${id}/sync-family`, {
      method: 'POST'
    });
  },

  async deleteProfile(id: string): Promise<void> {
    await apiFetch<void>(`${API_BASE}/profiles/${id}`, { method: 'DELETE' });
  },

  // Family Sharing Exclusions
  async getFamilyExclusions(): Promise<Array<{ steamAppId: number; title?: string; reason?: string; createdAt: string }>> {
    return apiFetch<Array<{ steamAppId: number; title?: string; reason?: string; createdAt: string }>>(`${API_BASE}/family-sharing/exclusions`);
  },

  async excludeFamilyGame(steamAppId: number, reason?: string): Promise<{ success: boolean; steamAppId: number; reason?: string }> {
    return apiFetch<{ success: boolean; steamAppId: number; reason?: string }>(`${API_BASE}/family-sharing/exclude`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steamAppId, reason })
    });
  },

  async includeFamilyGame(steamAppId: number): Promise<{ success: boolean; steamAppId: number }> {
    return apiFetch<{ success: boolean; steamAppId: number }>(`${API_BASE}/family-sharing/include`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steamAppId })
    });
  },

  async autoDetectFamilyExclusions(steamAppIds?: number[]): Promise<{
    scannedCount: number;
    excludedCount: number;
    newlyExcluded: Array<{ steamAppId: number; title?: string; reason: string }>;
  }> {
    return apiFetch(`${API_BASE}/family-sharing/auto-detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steamAppIds })
    });
  },

  // Games & Wishlist
  async getWishlistGames(options: WishlistFilterOptions = {}): Promise<{
    games: Game[];
    total: number;
    activeProfile: Profile | null;
    page: number;
    limit: number;
  }> {
    const params = new URLSearchParams();
    if (options.search) params.set('search', options.search);
    if (options.sort) params.set('sort', options.sort);
    if (options.saleOnly) params.set('saleOnly', 'true');
    if (options.majorDealsOnly) params.set('majorDealsOnly', 'true');
    if (options.allTimeLowOnly) params.set('allTimeLowOnly', 'true');
    if (options.historicalLowOnly) params.set('historicalLowOnly', 'true');
    if (options.isFreeOnly !== undefined) params.set('isFreeOnly', String(options.isFreeOnly));
    if (options.underPrice) params.set('underPrice', String(options.underPrice));
    if (options.minPrice !== undefined) params.set('minPrice', String(options.minPrice));
    if (options.maxPrice !== undefined) params.set('maxPrice', String(options.maxPrice));
    if (options.minDiscount !== undefined) params.set('minDiscount', String(options.minDiscount));
    if (options.minDealScore !== undefined) params.set('minDealScore', String(options.minDealScore));
    if (options.minConfidence !== undefined) params.set('minConfidence', String(options.minConfidence));
    if (options.minMetacritic !== undefined) params.set('minMetacritic', String(options.minMetacritic));
    if (options.minSteamRating !== undefined) params.set('minSteamRating', String(options.minSteamRating));
    if (options.belowTypicalSaleOnly) params.set('belowTypicalSaleOnly', 'true');
    if (options.hidePricingErrors) params.set('hidePricingErrors', 'true');
    if (options.hideProvisional) params.set('hideProvisional', 'true');
    if (options.buyOnly) params.set('buyOnly', 'true');
    if (options.targetReachedOnly) params.set('targetReachedOnly', 'true');
    if (options.merchantType) params.set('merchantType', options.merchantType);
    if (options.hasPricingErrors) params.set('hasPricingErrors', 'true');
    if (options.hideUnreleased) params.set('hideUnreleased', 'true');
    if (options.hideDlcs) params.set('hideDlcs', 'true');
    if (options.dlcOnly) params.set('dlcOnly', 'true');
    if (options.verifiedOnly) params.set('verifiedOnly', 'true');
    if (options.hideStale) params.set('hideStale', 'true');
    if (options.voucherFreeOnly) params.set('voucherFreeOnly', 'true');
    if (options.regionType) params.set('regionType', options.regionType);
    if (options.includeFreeGames) params.set('includeFreeGames', 'true');
    if (options.hideFamilyShared) params.set('hideFamilyShared', 'true');
    if (options.priceEvent) params.set('priceEvent', options.priceEvent);
    if (options.actionDecision && options.actionDecision.length > 0) {
      params.set('actionDecision', options.actionDecision.join(','));
    }
    if (options.page) params.set('page', String(options.page));
    if (options.limit) params.set('limit', String(options.limit));

    return apiFetch<{
      games: Game[];
      total: number;
      activeProfile: Profile | null;
      page: number;
      limit: number;
    }>(`${API_BASE}/games?${params.toString()}`);
  },

  async getWishlistStatistics(): Promise<WishlistStatistics> {
    return apiFetch<WishlistStatistics>(`${API_BASE}/wishlist/statistics`);
  },

  async getBestDeals(paramsOrLimit?: number | BestDealsParams): Promise<BestDealsResponse> {
    const params: BestDealsParams = typeof paramsOrLimit === 'number'
      ? { limit: paramsOrLimit }
      : (paramsOrLimit || {});
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.merchantType) query.set('merchantType', params.merchantType);
    if (params.maxPrice !== undefined) query.set('maxPrice', String(params.maxPrice));
    if (params.search) query.set('search', params.search);
    if (params.sort) query.set('sort', params.sort);
    if (params.minTier) query.set('minTier', params.minTier);

    const queryString = query.toString();
    const url = `${API_BASE}/wishlist/best-deals${queryString ? `?${queryString}` : ''}`;
    return apiFetch<BestDealsResponse>(url);
  },

  async getGameDetails(id: string): Promise<{
    game: Game;
    offers: Offer[];
    history: PriceHistoryEntry[];
  }> {
    return apiFetch<{
      game: Game;
      offers: Offer[];
      history: PriceHistoryEntry[];
    }>(`${API_BASE}/games/${id}`);
  },

  async getPriceIntelligence(id: string): Promise<PriceIntelligenceResponse> {
    return apiFetch<PriceIntelligenceResponse>(`${API_BASE}/games/${id}/intelligence`);
  },

  async refreshGame(id: string): Promise<RefreshGameResult> {
    return apiFetch<RefreshGameResult>(`${API_BASE}/games/${id}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includeKeyshops: true })
    });
  },

  async getSourceOverrides(gameId: string): Promise<{
    gameId: string;
    steamAppId: number;
    itadId: string | null;
    nexardaId: number | null;
    overrides: GameSourceOverrideItem[];
  }> {
    return apiFetch(`${API_BASE}/games/${gameId}/source-overrides`);
  },

  async searchNexardaCandidates(gameId: string, q?: string): Promise<{
    query: string;
    candidates: NexardaCandidate[];
  }> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return apiFetch(`${API_BASE}/games/${gameId}/sources/nexarda/search${query}`);
  },

  async setSourceOverride(gameId: string, payload: {
    sourceCode: SourceCode;
    externalId?: string | null;
    isDisabled?: boolean;
    note?: string | null;
    invalidateExisting?: boolean;
    reload?: boolean;
  }): Promise<{
    success: boolean;
    override: GameSourceOverrideItem;
    invalidatedCount: number;
    offers: Offer[];
  }> {
    return apiFetch(`${API_BASE}/games/${gameId}/source-overrides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  async deleteSourceOverride(gameId: string, sourceCode: SourceCode): Promise<{ success: boolean; removed: boolean }> {
    return apiFetch(`${API_BASE}/games/${gameId}/source-overrides/${encodeURIComponent(sourceCode)}`, {
      method: 'DELETE'
    });
  },

  async setOfferValidity(offerId: string, isValid: boolean): Promise<{ success: boolean; gameId: string; isValid: boolean }> {
    return apiFetch(`${API_BASE}/offers/${encodeURIComponent(offerId)}/validity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isValid })
    });
  },

  // Sync
  async startSync(options: { forceRefresh?: boolean; sources?: SourceCode[] } = {}): Promise<SyncProgressUpdate> {
    return apiFetch<SyncProgressUpdate>(`${API_BASE}/sync/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
  },

  async cancelSync(): Promise<void> {
    await apiFetch<void>(`${API_BASE}/sync/cancel`, { method: 'POST' });
  },

  async getSyncStatus(): Promise<SyncProgressUpdate> {
    return apiFetch<SyncProgressUpdate>(`${API_BASE}/sync/status`);
  },

  // Sources & Diagnostics
  async getSources(): Promise<SourceStatus[]> {
    return apiFetch<SourceStatus[]>(`${API_BASE}/sources`);
  },

  async toggleSource(code: SourceCode, isEnabled: boolean): Promise<void> {
    await apiFetch<void>(`${API_BASE}/sources/${code}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isEnabled })
    });
  },

  async resetSource(code: SourceCode): Promise<void> {
    await apiFetch<void>(`${API_BASE}/sources/${code}/reset`, {
      method: 'POST'
    });
  },

  // Anomalies
  async getAnomalies(): Promise<Anomaly[]> {
    try {
      const data = await apiFetch<Anomaly[]>(`${API_BASE}/anomalies`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async dismissAnomaly(id: string): Promise<void> {
    await apiFetch<void>(`${API_BASE}/anomalies/${id}/dismiss`, { method: 'POST' });
  },

  async sendAnomalyFeedback(id: string, feedback: 'CONFIRMED_ERROR' | 'FALSE_POSITIVE' | 'DISMISSED'): Promise<void> {
    await apiFetch<void>(`${API_BASE}/anomalies/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ feedback }),
      headers: { 'Content-Type': 'application/json' }
    });
  },

  async getAnomalyStats(): Promise<{
    merchants: Array<{
      merchantId: string;
      merchantName: string;
      confirmedCount: number;
      falsePositiveCount: number;
      dismissedCount: number;
      totalFeedback: number;
      precision: number;
    }>;
    totalConfirmed: number;
    totalFalsePositive: number;
    totalDismissed: number;
    overallPrecision: number;
  }> {
    return apiFetch(`${API_BASE}/anomalies/stats`);
  },

  async dismissAllAnomalies(): Promise<void> {
    await apiFetch<void>(`${API_BASE}/anomalies/dismiss-all`, { method: 'POST' });
  },

  // Discord Notifications
  async getDiscordSettings(): Promise<DiscordSettings> {
    return apiFetch<DiscordSettings>(`${API_BASE}/settings/discord`);
  },

  async saveDiscordSettings(settings: Partial<DiscordSettings>): Promise<DiscordSettings> {
    return apiFetch<DiscordSettings>(`${API_BASE}/settings/discord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
  },

  async testDiscordWebhook(webhookUrl?: string): Promise<{ success: boolean; message?: string }> {
    return apiFetch<{ success: boolean; message?: string }>(`${API_BASE}/settings/discord/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl })
    });
  },

  async setTargetPrice(gameId: string, targetPriceEur: number | null): Promise<{ success: boolean; gameId: string; targetPriceEur: number | null }> {
    return apiFetch<{ success: boolean; gameId: string; targetPriceEur: number | null }>(`${API_BASE}/wishlist/${gameId}/target-price`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetPriceEur })
    });
  },

  getOffersExportCsvUrl(): string {
    return `${API_BASE}/export/offers.csv`;
  },

  async getExchangeRates(): Promise<{
    base: string;
    rates: Record<string, number>;
    isFallback?: boolean;
    lastFetchedAt?: string | null;
    rateAgeHours?: number | null;
  }> {
    return apiFetch(`${API_BASE}/exchange-rates`);
  },

  // Purchase Journal & Savings Tracker
  async getPurchases(profileId?: string): Promise<Purchase[]> {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    return apiFetch<Purchase[]>(`${API_BASE}/purchases${query}`);
  },

  async recordPurchase(data: {
    profileId?: string;
    gameId: string;
    offerId?: string;
    merchantId?: string;
    priceEur: number;
    purchasedAt?: string;
    notes?: string;
  }): Promise<Purchase> {
    return apiFetch<Purchase>(`${API_BASE}/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  async deletePurchase(id: string): Promise<void> {
    await apiFetch<void>(`${API_BASE}/purchases/${id}`, { method: 'DELETE' });
  },

  async getSavingsSummary(profileId?: string): Promise<SavingsSummary> {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    return apiFetch<SavingsSummary>(`${API_BASE}/purchases/savings${query}`);
  },

  // Backups
  async createBackup(): Promise<{ success: boolean; backup: any }> {
    return apiFetch<{ success: boolean; backup: any }>(`${API_BASE}/backup`, {
      method: 'POST'
    });
  },

  async getBackups(): Promise<{ success: boolean; count: number; backups: any[] }> {
    return apiFetch<{ success: boolean; count: number; backups: any[] }>(`${API_BASE}/backups`);
  }
};

