import React from 'react';
import type { WishlistFilterOptions } from '../../types.js';
import { 
  X, 
  Sparkles, 
  Target, 
  Trophy, 
  TrendingDown, 
  Users, 
  ThumbsUp,
  ShieldCheck 
} from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext.js';

interface ActiveFilterBadgesProps {
  filters: WishlistFilterOptions;
  isFiltered: boolean;
  onFilterChange: (newFilters: Partial<WishlistFilterOptions>) => void;
  onResetAll: () => void;
}

export const ActiveFilterBadges: React.FC<ActiveFilterBadgesProps> = ({
  filters,
  isFiltered,
  onFilterChange,
  onResetAll
}) => {
  const { currencyInfo } = useCurrency();

  if (!isFiltered) return null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
      <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700 }}>
        Active:
      </span>

      {filters.search && (
        <span className="filter-active-tag">
          Search: "{filters.search}"
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ search: '', page: 1 })} />
        </span>
      )}

      {filters.buyOnly && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(251, 191, 36, 0.4)', color: '#fbbf24' }}>
          <Sparkles size={11} style={{ marginRight: 4 }} />
          Buy Recommendations
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ buyOnly: false, minDealScore: filters.minDealScore === 70 ? undefined : filters.minDealScore, page: 1 })} />
        </span>
      )}

      {filters.targetReachedOnly && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(34, 211, 165, 0.4)', color: 'var(--down)' }}>
          <Target size={11} style={{ marginRight: 4 }} />
          Target Reached
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ targetReachedOnly: false, page: 1 })} />
        </span>
      )}

      {filters.officialHistoricalLowOnly && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(16, 185, 129, 0.4)', color: '#10b981' }}>
          <ShieldCheck size={11} style={{ marginRight: 4 }} />
          Official Store Record Lows
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ officialHistoricalLowOnly: false, page: 1 })} />
        </span>
      )}

      {filters.freshDropsDays && filters.freshDropsDays > 0 && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(245, 158, 11, 0.4)', color: '#f59e0b' }}>
          <TrendingDown size={11} style={{ marginRight: 4 }} />
          Fresh Drops (≤ {filters.freshDropsDays} {filters.freshDropsDays === 1 ? 'day' : 'days'})
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ freshDropsDays: undefined, activePill: 'all', page: 1 })} />
        </span>
      )}

      {filters.belowTypicalSaleOnly && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(34, 211, 165, 0.4)', color: 'var(--down)' }}>
          <TrendingDown size={11} style={{ marginRight: 4 }} />
          Below Typical Sale
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ belowTypicalSaleOnly: false, page: 1 })} />
        </span>
      )}

      {filters.minDealScore !== undefined && filters.minDealScore > 0 && (
        <span className="filter-active-tag">
          Score ≥ {filters.minDealScore}
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ minDealScore: undefined, page: 1 })} />
        </span>
      )}

      {filters.minMetacritic !== undefined && filters.minMetacritic > 0 && (
        <span className="filter-active-tag">
          <Trophy size={11} style={{ marginRight: 4 }} />
          Metacritic ≥ {filters.minMetacritic}
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ minMetacritic: undefined, page: 1 })} />
        </span>
      )}

      {filters.minSteamRating !== undefined && filters.minSteamRating > 0 && (
        <span className="filter-active-tag">
          <ThumbsUp size={11} style={{ marginRight: 4 }} />
          Steam Reviews ≥ {filters.minSteamRating}%
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ minSteamRating: undefined, page: 1 })} />
        </span>
      )}

      {filters.minDiscount !== undefined && filters.minDiscount > 0 && (
        <span className="filter-active-tag">
          Discount ≥ {filters.minDiscount}%
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ minDiscount: undefined, page: 1 })} />
        </span>
      )}

      {filters.minPrice !== undefined && filters.minPrice > 0 && (
        <span className="filter-active-tag">
          Min: {currencyInfo.symbol}{filters.minPrice}
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ minPrice: undefined, page: 1 })} />
        </span>
      )}

      {filters.maxPrice !== undefined && filters.maxPrice > 0 && (
        <span className="filter-active-tag">
          Max: {currencyInfo.symbol}{filters.maxPrice}
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ maxPrice: undefined, underPrice: undefined, page: 1 })} />
        </span>
      )}

      {filters.merchantType === 'official' && (
        <span className="filter-active-tag">
          Official Stores Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ merchantType: 'all', page: 1 })} />
        </span>
      )}

      {filters.merchantType === 'keyshop' && (
        <span className="filter-active-tag">
          Keyshops Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ merchantType: 'all', page: 1 })} />
        </span>
      )}

      {filters.allTimeLowOnly && (
        <span className="filter-active-tag">
          All-Time Low Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ allTimeLowOnly: false, page: 1 })} />
        </span>
      )}

      {filters.saleOnly && (
        <span className="filter-active-tag">
          On Sale Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ saleOnly: false, page: 1 })} />
        </span>
      )}

      {filters.hideUnreleased && (
        <span className="filter-active-tag">
          Hide Unreleased
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ hideUnreleased: false, page: 1 })} />
        </span>
      )}

      {filters.hideDlcs && (
        <span className="filter-active-tag">
          Hide DLCs
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ hideDlcs: false, page: 1 })} />
        </span>
      )}

      {filters.dlcOnly && (
        <span className="filter-active-tag">
          DLCs Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ dlcOnly: false, page: 1 })} />
        </span>
      )}

      {filters.verifiedOnly && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}>
          <ShieldCheck size={11} style={{ marginRight: 4 }} />
          Verified Steam Only
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ verifiedOnly: false, page: 1 })} />
        </span>
      )}

      {filters.hideStale && (
        <span className="filter-active-tag">
          Hide Stale (&gt;72h)
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ hideStale: false, page: 1 })} />
        </span>
      )}

      {filters.voucherFreeOnly && (
        <span className="filter-active-tag">
          No Voucher Required
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ voucherFreeOnly: false, page: 1 })} />
        </span>
      )}

      {filters.regionType && (
        <span className="filter-active-tag">
          Region: {filters.regionType === 'EU' ? 'HU + EU' : filters.regionType}
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ regionType: undefined, page: 1 })} />
        </span>
      )}

      {filters.includeFreeGames && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(16, 185, 129, 0.4)', color: '#34d399' }}>
          Include Free Games
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ includeFreeGames: false, page: 1 })} />
        </span>
      )}

      {filters.hideFamilyShared && (
        <span className="filter-active-tag" style={{ borderColor: 'rgba(59, 130, 246, 0.4)', color: '#60a5fa' }}>
          <Users size={11} style={{ marginRight: 4 }} />
          Hide Family Shared
          <X size={12} className="tag-remove-icon" onClick={() => onFilterChange({ hideFamilyShared: false, page: 1 })} />
        </span>
      )}

      <button
        type="button"
        onClick={onResetAll}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--color-primary)',
          fontSize: 12,
          cursor: 'pointer',
          textDecoration: 'underline',
          padding: '2px 4px'
        }}
      >
        Clear all
      </button>
    </div>
  );
};
