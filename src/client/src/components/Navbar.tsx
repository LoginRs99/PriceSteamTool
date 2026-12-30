import React, { useState, useRef, useEffect } from 'react';
import type { Profile, SyncProgressUpdate, SourceStatus } from '../types.js';
import { RefreshCw, User, Activity, Download, Globe, Bell, Zap, HelpCircle, MoreHorizontal } from 'lucide-react';
import { useCurrency, CURRENCY_MAP, type SupportedCurrency } from '../context/CurrencyContext.js';

interface NavbarProps {
  activeProfile: Profile | null;
  syncProgress: SyncProgressUpdate | null;
  sources?: SourceStatus[];
  onOpenProfiles: () => void;
  onOpenSources: () => void;
  onOpenDiscord: () => void;
  onTriggerSync: () => void;
  onLogoClick?: () => void;
  onOpenShortcuts?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeProfile,
  syncProgress,
  sources,
  onOpenProfiles,
  onOpenSources,
  onOpenDiscord,
  onTriggerSync,
  onLogoClick,
  onOpenShortcuts,
}) => {
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toolsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsOpen]);

  const hasDegradedSource = (sources && sources.some(s => s.isEnabled && (s.state === 'BACKOFF' || s.state === 'COOLDOWN' || s.state === 'PAUSED' || s.failureCount > 0 || s.rateLimitCount > 0)))
    || (syncProgress?.sourceProgress ? Object.values(syncProgress.sourceProgress).some(p => p.state === 'BACKOFF' || p.state === 'PAUSED') : false);
  const { currency, setCurrency, isFallback, lastFetchedAt, rateAgeHours } = useCurrency();
  const isFxStale = !isFallback && rateAgeHours !== null && rateAgeHours > 24;
  const fxWarningLabel = isFallback ? 'FX: Fallback' : isFxStale ? `FX: Stale (${Math.round(rateAgeHours!)}h)` : null;
  const fxWarningTitle = isFallback
    ? 'Using built-in fallback FX rates — EUR conversions may differ slightly from live rates.'
    : isFxStale
      ? `FX rates are ${Math.round(rateAgeHours!)} hours old${lastFetchedAt ? ` (fetched ${new Date(lastFetchedAt).toLocaleString()})` : ''}.`
      : undefined;
  const isSyncing = syncProgress?.status === 'RUNNING';
  const percent = syncProgress && syncProgress.totalGames > 0
    ? Math.round((syncProgress.processedGames / syncProgress.totalGames) * 100)
    : 0;

  return (
    <header className="navbar">
      {isSyncing && (
        <div
          className="topline-sync-progress"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Wishlist synchronization progress"
        >
          <div className="topline-sync-bar" style={{ width: `${percent}%` }} />
        </div>
      )}

      <div
        className="brand"
        onClick={onLogoClick}
        role={onLogoClick ? 'button' : undefined}
        tabIndex={onLogoClick ? 0 : undefined}
        onKeyDown={onLogoClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onLogoClick(); } } : undefined}
        style={{ cursor: onLogoClick ? 'pointer' : 'default', userSelect: 'none' }}
        title={onLogoClick ? 'Return to Wishlist Deals' : undefined}
      >
        <div className="brand-icon"><Zap size={16} fill="currentColor" aria-hidden="true" /></div>
        <div className="brand-name">
          PRICETOOL
          {isSyncing && (
            <span className="telemetry-badge pulse-syncing">
              <span className="telemetry-dot" />
              {`SYNCING ${percent > 0 ? `${percent}%` : 'ACTIVE'}`}
            </span>
          )}
        </div>
      </div>

      <div className="nav-actions">
        {/* Currency Switcher */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <Globe size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
            className="btn btn-outline"
            aria-label="Display currency"
            style={{
              padding: '5px 8px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: 'var(--bg-surface-elevated)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)'
            }}
            title="Switch display currency"
          >
            {Object.values(CURRENCY_MAP).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
          {fxWarningLabel && (
            <span
              className="fx-status-badge"
              title={fxWarningTitle}
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: '#f59e0b',
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                borderRadius: 'var(--radius-sm)',
                padding: '3px 6px',
                whiteSpace: 'nowrap'
              }}
            >
              {fxWarningLabel}
            </span>
          )}
        </div>

        {/* Source Health & Diagnostics */}
        <button
          type="button"
          className="btn btn-outline"
          onClick={onOpenSources}
          title={hasDegradedSource ? 'Some upstream sources in backoff/cooldown' : 'All upstream sources healthy'}
          style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Activity size={15} aria-hidden="true" />
          <span>Sources</span>
          <span
            aria-hidden="true"
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              backgroundColor: hasDegradedSource ? '#f59e0b' : '#10b981',
              display: 'inline-block',
              boxShadow: hasDegradedSource ? '0 0 5px rgba(245, 158, 11, 0.6)' : '0 0 5px rgba(16, 185, 129, 0.6)'
            }}
          />
        </button>

        {/* Secondary Tools Overflow Menu */}
        <div ref={toolsRef} className="navbar-tools-wrap">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setToolsOpen(o => !o)}
            aria-haspopup="menu"
            aria-expanded={toolsOpen}
            aria-label="More tools"
            title="Tools (Export CSV, Discord Alerts, Shortcuts)"
            style={{ padding: '6px 8px', display: 'inline-flex', alignItems: 'center' }}
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </button>

          {toolsOpen && (
            <div className="navbar-tools-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="navbar-tools-item"
                title="Discord Webhook Deal Alerts"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenDiscord();
                }}
              >
                <Bell size={14} style={{ color: '#5865F2' }} aria-hidden="true" />
                <span>Discord Alerts</span>
              </button>

              <a
                role="menuitem"
                href="/api/export/offers.csv?extended=true"
                download="priceSteamTool-offers-export.csv"
                className="navbar-tools-item"
                title="Export all current offers for wishlist games as CSV (includes region, platform, voucher & observation timestamp)"
                onClick={() => setToolsOpen(false)}
              >
                <Download size={14} aria-hidden="true" />
                <span>Export CSV</span>
              </a>

              {onOpenShortcuts && (
                <button
                  type="button"
                  role="menuitem"
                  className="navbar-tools-item"
                  title="Keyboard shortcuts (?)"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenShortcuts();
                  }}
                >
                  <HelpCircle size={14} aria-hidden="true" />
                  <span>Shortcuts (?)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Profile Switcher */}
        <button type="button" className="btn btn-secondary" onClick={onOpenProfiles}>
          <User size={15} aria-hidden="true" />
          <span>{activeProfile ? activeProfile.name : 'Select Profile'}</span>
        </button>

        {/* Sync Wishlist Action */}
        <button
          type="button"
          className="btn btn-primary"
          onClick={onTriggerSync}
          disabled={isSyncing || !activeProfile}
          title={!activeProfile ? 'Configure a Steam profile first' : 'Synchronize wishlist and prices'}
        >
          <RefreshCw size={15} className={isSyncing ? 'spin-icon' : ''} aria-hidden="true" />
          <span>{isSyncing ? `Syncing${percent > 0 ? ` (${percent}%)` : '…'}` : 'Sync Wishlist'}</span>
        </button>
      </div>
    </header>
  );
};
