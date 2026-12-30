import React, { useEffect, useState, useCallback } from 'react';
import { api, type GameSourceOverrideItem, type NexardaCandidate } from '../../api.js';
import type { SourceCode } from '../../types.js';
import { Link2, Search, RotateCcw, Ban, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';

interface SourceMatchesPanelProps {
  gameId: string;
  gameTitle: string;
  onChanged?: () => void;
}

const OVERRIDABLE_SOURCES: Array<{ code: Extract<SourceCode, 'itad' | 'nexarda' | 'cheapshark' | 'ggdeals' | 'superduperbundle'>; label: string }> = [
  { code: 'nexarda', label: 'NEXARDA' },
  { code: 'itad', label: 'ITAD' },
  { code: 'ggdeals', label: 'GG.deals' },
  { code: 'cheapshark', label: 'CheapShark' },
  { code: 'superduperbundle', label: 'SuperDuperBundle' },
];

export const SourceMatchesPanel: React.FC<SourceMatchesPanelProps> = ({
  gameId,
  gameTitle,
  onChanged,
}) => {
  const [itadId, setItadId] = useState<string | null>(null);
  const [nexardaId, setNexardaId] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<GameSourceOverrideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(gameTitle);
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<NexardaCandidate[] | null>(null);
  const [expanded, setExpanded] = useState(false);

  const loadOverrides = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSourceOverrides(gameId);
      setItadId(res.itadId);
      setNexardaId(res.nexardaId);
      setOverrides(res.overrides || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load source matches');
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    setSearchQuery(gameTitle);
    setCandidates(null);
    setStatusMsg(null);
    loadOverrides();
  }, [gameId, gameTitle, loadOverrides]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q || searching) return;
    setSearching(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await api.searchNexardaCandidates(gameId, q);
      setCandidates(res.candidates || []);
    } catch (err: any) {
      setError(err?.message || 'NEXARDA search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectCandidate = async (candidate: NexardaCandidate) => {
    setBusyKey(`pick-${candidate.id}`);
    setError(null);
    setStatusMsg(null);
    try {
      await api.setSourceOverride(gameId, {
        sourceCode: 'nexarda',
        externalId: String(candidate.id),
        isDisabled: false,
        note: `Manual match: ${candidate.name}${candidate.releaseYear ? ` (${candidate.releaseYear})` : ''}`,
        invalidateExisting: true,
        reload: true,
      });
      setStatusMsg(`Matched NEXARDA #${candidate.id} (${candidate.name}) and reloaded prices.`);
      await loadOverrides();
      onChanged?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to save source match');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleDisable = async (sourceCode: SourceCode, disable: boolean) => {
    setBusyKey(`toggle-${sourceCode}`);
    setError(null);
    setStatusMsg(null);
    try {
      await api.setSourceOverride(gameId, {
        sourceCode,
        isDisabled: disable,
        invalidateExisting: disable,
        reload: false,
      });
      setStatusMsg(disable ? `Disabled ${sourceCode.toUpperCase()} for this game.` : `Re-enabled ${sourceCode.toUpperCase()} for this game.`);
      await loadOverrides();
      onChanged?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to update source override');
    } finally {
      setBusyKey(null);
    }
  };

  const handleReset = async (sourceCode: SourceCode) => {
    setBusyKey(`reset-${sourceCode}`);
    setError(null);
    setStatusMsg(null);
    try {
      await api.deleteSourceOverride(gameId, sourceCode);
      setStatusMsg(`Reset ${sourceCode.toUpperCase()} override to automatic matching.`);
      await loadOverrides();
      onChanged?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to reset source override');
    } finally {
      setBusyKey(null);
    }
  };

  const getOverride = (code: SourceCode) => overrides.find(o => o.sourceCode === code);
  const disabledCount = overrides.filter(o => o.isDisabled).length;
  const manualCount = overrides.filter(o => o.externalId && !o.isDisabled).length;
  const summaryLabel = disabledCount > 0
    ? `${disabledCount} disabled`
    : manualCount > 0
      ? `${manualCount} manual`
      : 'Auto';

  return (
    <section
      aria-label="Source matches and overrides"
      style={{
        marginTop: 8,
        padding: expanded ? '12px 14px' : '10px 14px',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-surface-elevated)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: expanded ? 12 : 0,
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'none',
          border: 'none',
          padding: 0,
          color: 'var(--text-primary)',
          cursor: 'pointer',
          gap: 8,
          textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link2 size={14} color="var(--accent-blue)" aria-hidden="true" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>
            Source Matches &amp; Manual Overrides
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              padding: '1px 6px',
              borderRadius: 'var(--radius-sm)',
              background: disabledCount > 0 ? 'rgba(239, 68, 68, 0.14)' : manualCount > 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(148, 163, 184, 0.12)',
              color: disabledCount > 0 ? '#f87171' : manualCount > 0 ? '#38bdf8' : 'var(--dim)',
              border: '1px solid var(--line)',
            }}
          >
            {summaryLabel}
          </span>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
          <span>{expanded ? 'Hide' : 'Manage'}</span>
          {expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </span>
      </button>

      {expanded && (
        <>
          {error && (
        <div role="alert" style={{ fontSize: 12, color: '#f87171', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 4, padding: '6px 10px' }}>
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" style={{ fontSize: 12, color: '#34d399', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 4, padding: '6px 10px' }}>
          {statusMsg}
        </div>
      )}

      {/* Current IDs & Per-Source Disable/Reset */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
        {OVERRIDABLE_SOURCES.map(({ code, label }) => {
          const ov = getOverride(code);
          const isDisabled = Boolean(ov?.isDisabled);
          const currentId = code === 'nexarda'
            ? (ov?.externalId ?? (nexardaId != null ? String(nexardaId) : null))
            : code === 'itad'
              ? (ov?.externalId ?? itadId)
              : (ov?.externalId ?? null);

          return (
            <div
              key={code}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface)',
                border: `1px solid ${isDisabled ? 'rgba(239, 68, 68, 0.35)' : 'var(--line)'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{label}</span>
                  {isDisabled && (
                    <span style={{ fontSize: 10, color: '#f87171', fontWeight: 700 }}>DISABLED</span>
                  )}
                  {ov?.externalId && !isDisabled && (
                    <span style={{ fontSize: 10, color: '#38bdf8', fontWeight: 700 }}>MANUAL</span>
                  )}
                </div>
                <div className="ticker-num" style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {loading ? 'Loading...' : currentId ? `ID: ${currentId}` : 'Auto / Unmapped'}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busyKey === `toggle-${code}` || loading}
                  onClick={() => handleToggleDisable(code, !isDisabled)}
                  style={{ padding: '3px 6px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  title={isDisabled ? `Enable ${label} for this game` : `Disable ${label} for this game and hide its offers`}
                >
                  <Ban size={11} />
                  <span>{isDisabled ? 'Enable' : 'Disable'}</span>
                </button>
                {ov && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={busyKey === `reset-${code}` || loading}
                    onClick={() => handleReset(code)}
                    style={{ padding: '3px 6px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    title={`Reset ${label} override to automatic matching`}
                    aria-label={`Reset ${label} override`}
                  >
                    <RotateCcw size={11} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* NEXARDA Manual Candidate Search */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search NEXARDA game title..."
            aria-label="Search NEXARDA game candidates"
            style={{
              width: '100%',
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--surface)',
              color: 'var(--text-primary)',
              fontSize: 12,
            }}
          />
        </div>
        <button
          type="submit"
          className="btn btn-secondary"
          disabled={searching || !searchQuery.trim()}
          style={{ padding: '6px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          {searching ? <RefreshCw size={12} className="spin-icon" /> : <Search size={12} />}
          <span>{searching ? 'Searching...' : 'Find NEXARDA Match'}</span>
        </button>
      </form>

      {candidates && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {candidates.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              No NEXARDA candidates found for "{searchQuery}".
            </div>
          ) : (
            candidates.slice(0, 8).map((c) => {
              const isCurrent = nexardaId === c.id;
              return (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface)',
                    border: `1px solid ${isCurrent ? 'rgba(56, 189, 248, 0.45)' : 'var(--line)'}`,
                    fontSize: 12,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{c.name}</span>
                    {c.releaseYear && (
                      <span className="ticker-num" style={{ color: 'var(--text-muted)', marginLeft: 6 }}>
                        ({c.releaseYear})
                      </span>
                    )}
                    <span className="ticker-num" style={{ color: 'var(--dim-2)', marginLeft: 8, fontSize: 11 }}>
                      #{c.id}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={isCurrent ? 'btn btn-outline' : 'btn btn-primary'}
                    disabled={busyKey === `pick-${c.id}`}
                    onClick={() => handleSelectCandidate(c)}
                    style={{ padding: '4px 10px', fontSize: 11, whiteSpace: 'nowrap' }}
                  >
                    {busyKey === `pick-${c.id}` ? 'Reloading...' : isCurrent ? 'Reload match' : 'Use match & reload'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
        </>
      )}
    </section>
  );
};
