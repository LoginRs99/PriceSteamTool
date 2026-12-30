import { useEffect, useRef } from 'react';
import type { WishlistFilterOptions } from '../../types.js';
import { getActivePill } from './QuickFilterPills.js';

export const QUICK_PILL_BASE: Partial<WishlistFilterOptions> = {
  buyOnly: false,
  targetReachedOnly: false,
  saleOnly: false,
  majorDealsOnly: false,
  allTimeLowOnly: false,
  officialHistoricalLowOnly: false,
      rareSalesOnly: false,
      subscriptionOnly: false,
  underPrice: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  minDiscount: undefined,
  minDealScore: undefined,
  minMetacritic: undefined,
  minSteamRating: undefined,
  belowTypicalSaleOnly: false,
  merchantType: 'all',
  hasPricingErrors: false,
  freshDropsDays: undefined,
  activePill: 'all',
  page: 1
};

export function useFilterState(
  filters: WishlistFilterOptions,
  onFilterChange: (newFilters: Partial<WishlistFilterOptions>) => void
) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        if (filters.search) {
          onFilterChange({ search: '', page: 1 });
        }
        searchInputRef.current?.blur();
        return;
      }

      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filters.search, onFilterChange]);

  // Calculate active filter count for badge
  let activeFilterCount = 0;
  if (filters.search) activeFilterCount++;
  if (filters.buyOnly) activeFilterCount++;
  if (filters.targetReachedOnly) activeFilterCount++;
  if (filters.saleOnly) activeFilterCount++;
  if (filters.minDiscount && filters.minDiscount > 0) activeFilterCount++;
  if (filters.allTimeLowOnly) activeFilterCount++;
  if (filters.officialHistoricalLowOnly) activeFilterCount++;
  if (filters.majorDealsOnly) activeFilterCount++;
  if (filters.minDealScore && filters.minDealScore > 0) activeFilterCount++;
  if (filters.minMetacritic && filters.minMetacritic > 0) activeFilterCount++;
  if (filters.minSteamRating && filters.minSteamRating > 0) activeFilterCount++;
  if (filters.belowTypicalSaleOnly) activeFilterCount++;
  if (filters.minPrice !== undefined && filters.minPrice > 0) activeFilterCount++;
  if (filters.maxPrice !== undefined && filters.maxPrice > 0) activeFilterCount++;
  if (filters.underPrice !== undefined && filters.underPrice > 0) activeFilterCount++;
  if (filters.merchantType && filters.merchantType !== 'all') activeFilterCount++;
  if (filters.hidePricingErrors) activeFilterCount++;
  if (filters.hideProvisional) activeFilterCount++;
  if (filters.hideUnreleased) activeFilterCount++;
  if (filters.hideDlcs) activeFilterCount++;
  if (filters.dlcOnly) activeFilterCount++;
  if (filters.verifiedOnly) activeFilterCount++;
  if (filters.hideStale) activeFilterCount++;
  if (filters.voucherFreeOnly) activeFilterCount++;
  if (filters.regionType) activeFilterCount++;
  if (filters.includeFreeGames) activeFilterCount++;
  if (filters.hideFamilyShared) activeFilterCount++;
  if (filters.freshDropsDays && filters.freshDropsDays > 0) activeFilterCount++;
  if (filters.rareSalesOnly) activeFilterCount++;
  if (filters.subscriptionOnly) activeFilterCount++;

  const isFiltered = Boolean(activeFilterCount > 0 || (filters.sort && filters.sort !== 'best_value'));

  const resetAllFilters = () => {
    onFilterChange({
      search: '',
      sort: 'best_value',
      saleOnly: false,
      majorDealsOnly: false,
      allTimeLowOnly: false,
  officialHistoricalLowOnly: false,
      targetReachedOnly: false,
      underPrice: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      minDiscount: undefined,
      minDealScore: undefined,
      minMetacritic: undefined,
      minSteamRating: undefined,
      belowTypicalSaleOnly: false,
      hidePricingErrors: false,
      hideProvisional: false,
      hideUnreleased: false,
      hideDlcs: false,
      dlcOnly: false,
      verifiedOnly: false,
      hideStale: false,
      voucherFreeOnly: false,
      regionType: undefined,
      includeFreeGames: false,
      hideFamilyShared: false,
      buyOnly: false,
      merchantType: 'all',
      hasPricingErrors: false,
      freshDropsDays: undefined,
  activePill: 'all',
      page: 1
    });
  };

  const setPill = (pill: string) => {
    const currentActive = getActivePill(filters);

    // If clicking the already active pill, toggle it off back to all games
    if (pill === currentActive && pill !== 'all') {
      onFilterChange({
        ...QUICK_PILL_BASE,
        freshDropsDays: undefined,
  activePill: 'all',
        sort: 'best_value'
      });
      return;
    }

    switch (pill) {
      case 'all':
        onFilterChange({
          ...QUICK_PILL_BASE,
          freshDropsDays: undefined,
  activePill: 'all',
          sort: 'best_value'
        });
        break;
      case 'buy_recommendations':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'buy_recommendations',
          buyOnly: true,
          minDealScore: 70,
          sort: 'best_value'
        });
        break;
      case 'target_reached':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'target_reached',
          targetReachedOnly: true,
          sort: 'best_value'
        });
        break;
      case 'fresh_drops':
      case 'fresh_drops_7d':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'fresh_drops',
          freshDropsDays: 7,
          sort: 'price_drops'
        });
        break;
      case 'fresh_drops_1d':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'fresh_drops_1d',
          freshDropsDays: 1,
          sort: 'price_drops'
        });
        break;
      case 'fresh_drops_3d':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'fresh_drops_3d',
          freshDropsDays: 3,
          sort: 'price_drops'
        });
        break;
      case 'best_deals':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'best_deals',
          minDealScore: 70,
          sort: 'best_value'
        });
        break;
      case 'exceptional':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'exceptional',
          minDealScore: 80,
          sort: 'deal_score_desc'
        });
        break;
      case 'below_typical':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'below_typical',
          belowTypicalSaleOnly: true,
          sort: 'best_value'
        });
        break;
      case 'metacritic_80':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'metacritic_80',
          minMetacritic: 80,
          sort: 'best_value'
        });
        break;
      case 'discount_75':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'discount_75',
          minDiscount: 75,
          saleOnly: true,
          sort: 'price_drops'
        });
        break;
      case 'discount_50':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'discount_50',
          minDiscount: 50,
          saleOnly: true,
          sort: 'price_drops'
        });
        break;
      case 'atl':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'atl',
          allTimeLowOnly: true,
          sort: 'near_atl'
        });
        break;
      case 'sale':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'sale',
          saleOnly: true,
          sort: 'price_drops'
        });
        break;
      case 'under_5':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'under_5',
          underPrice: 5,
          maxPrice: 5,
          sort: 'price_asc'
        });
        break;
      case 'under_10':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'under_10',
          underPrice: 10,
          maxPrice: 10,
          sort: 'price_asc'
        });
        break;
      case 'under_20':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'under_20',
          underPrice: 20,
          maxPrice: 20,
          sort: 'price_asc'
        });
        break;
      case 'official':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'official',
          merchantType: 'official',
          sort: 'best_value'
        });
        break;
      case 'keyshop':
        onFilterChange({
          ...QUICK_PILL_BASE,
          activePill: 'keyshop',
          merchantType: 'keyshop',
          sort: 'best_value'
        });
        break;
    }
  };

  return {
    searchInputRef,
    activeFilterCount,
    isFiltered,
    resetAllFilters,
    setPill
  };
}
