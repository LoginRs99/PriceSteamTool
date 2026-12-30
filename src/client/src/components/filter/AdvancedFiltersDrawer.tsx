import React from 'react';
import type { WishlistFilterOptions } from '../../types.js';
import { useCurrency } from '../../context/CurrencyContext.js';

interface AdvancedFiltersDrawerProps {
  filters: WishlistFilterOptions;
  onFilterChange: (newFilters: Partial<WishlistFilterOptions>) => void;
}

export const AdvancedFiltersDrawer: React.FC<AdvancedFiltersDrawerProps> = ({
  filters,
  onFilterChange
}) => {
  const { currencyInfo } = useCurrency();

  return (
    <div className="advanced-filters-panel" style={{
      background: 'var(--surface)',
      padding: '16px 20px',
      borderRadius: 'var(--radius-md)',
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 20,
      alignItems: 'flex-start',
      border: '1px solid var(--line)',
      boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.3)'
    }}>
      {/* Min Deal Score Slider */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--dim)' }}>
            Minimum Deal Score
          </label>
          <span className="ticker-num" style={{
            fontSize: 12,
            fontWeight: 700,
            color: (filters.minDealScore || 0) >= 80 ? 'var(--accent-purple)' : (filters.minDealScore || 0) >= 70 ? 'var(--down)' : 'var(--ink)',
            background: 'var(--bg-void)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)'
          }}>
            {filters.minDealScore ? `${filters.minDealScore} / 100` : 'Any Score'}
          </span>
        </div>
        <input 
          type="range" 
          min="0" 
          max="95" 
          step="5"
          value={filters.minDealScore || 0}
          onChange={(e) => onFilterChange({ minDealScore: parseInt(e.target.value, 10) || undefined, page: 1 })}
          style={{ accentColor: 'var(--down)', cursor: 'pointer', width: '100%' }}
        />
      </div>

      {/* Price Range Filter */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--dim)' }}>
          Price Range ({currencyInfo.symbol} {currencyInfo.code})
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="number"
            placeholder={`Min ${currencyInfo.symbol}`}
            min="0"
            value={filters.minPrice ?? ''}
            onChange={(e) => onFilterChange({ minPrice: e.target.value ? parseFloat(e.target.value) : undefined, page: 1 })}
            style={{
              width: '100%',
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              fontSize: 13
            }}
          />
          <span style={{ color: 'var(--text-muted)' }}>–</span>
          <input
            type="number"
            placeholder={`Max ${currencyInfo.symbol}`}
            min="0"
            value={filters.maxPrice ?? ''}
            onChange={(e) => onFilterChange({ maxPrice: e.target.value ? parseFloat(e.target.value) : undefined, page: 1 })}
            style={{
              width: '100%',
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              fontSize: 13
            }}
          />
        </div>
      </div>

      {/* Metacritic Score Filter */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label htmlFor="filter-metacritic" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--dim)' }}>
            Metacritic Score
          </label>
          <span className="ticker-num" style={{
            fontSize: 12,
            fontWeight: 700,
            color: (filters.minMetacritic || 0) >= 80 ? 'var(--up)' : 'var(--ink)',
            background: 'var(--bg-void)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)'
          }}>
            {filters.minMetacritic ? `${filters.minMetacritic}+` : 'Any Score'}
          </span>
        </div>
        <select
          id="filter-metacritic"
          className="select-input"
          aria-label="Filter by Metacritic score"
          style={{ padding: '7px 12px', fontSize: 13 }}
          value={filters.minMetacritic ?? ''}
          onChange={(e) => onFilterChange({ minMetacritic: e.target.value ? parseInt(e.target.value, 10) : undefined, page: 1 })}
        >
          <option value="">Any Metacritic Score</option>
          <option value="90">90+ Universal Acclaim</option>
          <option value="85">85+ Highly Acclaimed</option>
          <option value="80">80+ Generally Favorable</option>
          <option value="75">75+ Positive (75+)</option>
          <option value="70">70+ Above Average (70+)</option>
        </select>
      </div>

      {/* Steam Review Sentiment Filter */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label htmlFor="filter-steam-rating" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--dim)' }}>
            Steam User Reviews
          </label>
          <span className="ticker-num" style={{
            fontSize: 12,
            fontWeight: 700,
            color: (filters.minSteamRating || 0) >= 80 ? 'var(--up)' : 'var(--ink)',
            background: 'var(--bg-void)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)'
          }}>
            {filters.minSteamRating ? `${filters.minSteamRating}%+` : 'Any Rating'}
          </span>
        </div>
        <select
          id="filter-steam-rating"
          className="select-input"
          aria-label="Filter by Steam user reviews sentiment"
          style={{ padding: '7px 12px', fontSize: 13 }}
          value={filters.minSteamRating ?? ''}
          onChange={(e) => onFilterChange({ minSteamRating: e.target.value ? parseInt(e.target.value, 10) : undefined, page: 1 })}
        >
          <option value="">Any Steam Rating</option>
          <option value="90">90%+ Overwhelmingly Positive</option>
          <option value="80">80%+ Very Positive</option>
          <option value="70">70%+ Mostly Positive</option>
        </select>
      </div>

      {/* Fresh Drops Timeframe */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <label htmlFor="filter-fresh-drops" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Fresh Price Drops
          </label>
          {filters.freshDropsDays && (
            <span style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)', padding: '1px 6px', borderRadius: 3 }}>
              ≤ {filters.freshDropsDays} {filters.freshDropsDays === 1 ? 'day' : 'days'}
            </span>
          )}
        </div>
        <select
          id="filter-fresh-drops"
          className="select-input"
          aria-label="Filter by fresh price drops timeframe"
          style={{ padding: '7px 12px', fontSize: 13 }}
          value={filters.freshDropsDays ?? ''}
          onChange={(e) => onFilterChange({ freshDropsDays: e.target.value ? parseInt(e.target.value, 10) : undefined, page: 1 })}
        >
          <option value="">Any Time (All prices)</option>
          <option value="1">Last 24 Hours (Fresh Today)</option>
          <option value="2">Last 2 Days (48 Hours)</option>
          <option value="3">Last 3 Days</option>
          <option value="5">Last 5 Days</option>
          <option value="7">Last 7 Days (Past Week)</option>
        </select>
      </div>

      {/* Store Type & Region Selection */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="filter-store-type" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Store Verification
          </label>
          <select
            id="filter-store-type"
            className="select-input"
            style={{ padding: '7px 12px', fontSize: 13 }}
            value={filters.merchantType || 'all'}
            onChange={(e) => onFilterChange({ merchantType: e.target.value as any, page: 1 })}
          >
            <option value="all">All Stores (Official & Marketplaces)</option>
            <option value="official">Official Stores Only (Steam, Humble, etc.)</option>
            <option value="keyshop">Keyshops & Marketplaces (Eneba, Kinguin, etc.)</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="filter-region-type" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Activation Region
          </label>
          <select
            id="filter-region-type"
            className="select-input"
            aria-label="Filter by activation region"
            style={{ padding: '7px 12px', fontSize: 13 }}
            value={filters.regionType || ''}
            onChange={(e) => onFilterChange({ regionType: (e.target.value || undefined) as any, page: 1 })}
          >
            <option value="">All Regions</option>
            <option value="HU">Hungary (HU) Only</option>
            <option value="EU">Hungary &amp; EU (HU + EU)</option>
            <option value="GLOBAL">Global Only</option>
          </select>
        </div>
      </div>

      {/* Accuracy & Freshness Toggles */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.82rem' }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 2 }}>
          Accuracy &amp; Freshness
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.verifiedOnly)}
            onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked, page: 1 })}
          />
          <span style={{ color: '#38bdf8', fontWeight: 600 }}>Verified Steam Keys Only</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hideStale)}
            onChange={(e) => onFilterChange({ hideStale: e.target.checked, page: 1 })}
          />
          <span>Hide Stale Offers (&gt;72h old)</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.voucherFreeOnly)}
            onChange={(e) => onFilterChange({ voucherFreeOnly: e.target.checked, page: 1 })}
          />
          <span>No Voucher Code Required</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.officialHistoricalLowOnly)}
            onChange={(e) => onFilterChange({ officialHistoricalLowOnly: e.target.checked, page: 1 })}
          />
          <span style={{ color: '#10b981', fontWeight: 600 }}>🛡️ Official Store Record Lows Only</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hidePricingErrors)}
            onChange={(e) => onFilterChange({ hidePricingErrors: e.target.checked, page: 1 })}
          />
          <span>Hide Pricing Errors</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hideProvisional)}
            onChange={(e) => onFilterChange({ hideProvisional: e.target.checked, page: 1 })}
          />
          <span>Hide Provisional Deal Scores (&lt;5 price samples)</span>
        </label>
      </div>

      {/* Deal & Content Toggles */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.82rem' }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 2 }}>
          Deals &amp; Content
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.belowTypicalSaleOnly)}
            onChange={(e) => onFilterChange({ belowTypicalSaleOnly: e.target.checked, page: 1 })}
          />
          <span>Below Typical Sale Price</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.buyOnly)}
            onChange={(e) => onFilterChange({ buyOnly: e.target.checked, page: 1 })}
          />
          <span>Buy Recommendations Only</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.majorDealsOnly)}
            onChange={(e) => onFilterChange({ majorDealsOnly: e.target.checked, page: 1 })}
          />
          <span>Major Price Drops Only</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hideUnreleased)}
            onChange={(e) => onFilterChange({ hideUnreleased: e.target.checked, page: 1 })}
          />
          <span>Hide Unreleased (Coming Soon)</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hideDlcs)}
            onChange={(e) => onFilterChange({ hideDlcs: e.target.checked, dlcOnly: e.target.checked ? false : filters.dlcOnly, page: 1 })}
          />
          <span>Hide DLCs &amp; Add-ons</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.dlcOnly)}
            onChange={(e) => onFilterChange({ dlcOnly: e.target.checked, hideDlcs: e.target.checked ? false : filters.hideDlcs, page: 1 })}
          />
          <span>DLCs &amp; Add-ons Only</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.includeFreeGames)}
            onChange={(e) => onFilterChange({ includeFreeGames: e.target.checked, page: 1 })}
          />
          <span>Include Free-to-Play in Wishlist</span>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input 
            type="checkbox"
            checked={Boolean(filters.hideFamilyShared)}
            onChange={(e) => onFilterChange({ hideFamilyShared: e.target.checked, page: 1 })}
          />
          <span>Hide Family Shared Games (Family Library)</span>
        </label>
      </div>
    </div>
  );
};
