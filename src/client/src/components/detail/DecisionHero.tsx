import React from 'react';
import type { Game, Offer, PriceIntelligenceResponse } from '../../types.js';
import { Sparkline } from '../Sparkline.js';
import { 
  Sparkles, 
  Scale, 
  Clock, 
  CheckCircle, 
  ExternalLink,
  Copy,
  Check,
  AlertTriangle
} from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext.js';

interface DecisionHeroProps {
  game: Game;
  bestOffer?: Offer;
  officialReferenceEur?: number;
  intelligence?: PriceIntelligenceResponse;
  copiedVoucherId?: string | null;
  onCopyVoucher?: (offerId: string, voucherCode: string) => void;
}

export const DecisionHero: React.FC<DecisionHeroProps> = ({
  game,
  bestOffer,
  officialReferenceEur,
  intelligence,
  copiedVoucherId,
  onCopyVoucher
}) => {
  const { formatPrice } = useCurrency();
  const advice = intelligence?.advice || {
    decision: 'FAIR' as const,
    confidence: 'MEDIUM' as const,
    headline: 'Market Price Analysis',
    reasoning: ['Analysis based on current offers and available price history.']
  };

  const adviceColor = 
    advice.decision === 'BUY' ? 'var(--down)' : 
    advice.decision === 'FAIR' ? 'var(--accent-blue)' : 'var(--signal)';

  const adviceBg = 
    advice.decision === 'BUY' ? 'linear-gradient(135deg, var(--down-dim) 0%, var(--surface) 100%)' :
    advice.decision === 'FAIR' ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, var(--surface) 100%)' :
    'linear-gradient(135deg, var(--signal-dim) 0%, var(--surface) 100%)';

  const chartPoints = intelligence?.chartData?.points && intelligence.chartData.points.length > 0
    ? intelligence.chartData.points.map(p => p.priceEur)
    : undefined;

  const VERDICT_CONFIG: Record<string, { label: string; color: string }> = {
    INSTANT_BUY: { label: 'Instant Buy', color: '#10b981' },
    GREAT_DEAL: { label: 'Great Deal', color: '#06b6d4' },
    FAIR_DEAL: { label: 'Fair', color: '#3b82f6' },
    WAIT: { label: 'Wait', color: '#f59e0b' },
    OVERPRICED: { label: 'Overpriced', color: '#ef4444' }
  };
  const verdict = game.bestVerdict || bestOffer?.verdict;
  const verdictConfig = verdict ? VERDICT_CONFIG[verdict] : undefined;

  const refPrice = officialReferenceEur ?? game.basePriceEur;
  const isUncorroboratedDeepKeyshop = Boolean(
    bestOffer &&
    !bestOffer.isOfficial &&
    refPrice &&
    refPrice > 0 &&
    bestOffer.priceEur < refPrice * 0.5 &&
    (bestOffer.sourceAgreementCount ?? 1) <= 1
  );
  const showVerifyWarning = Boolean(
    bestOffer &&
    !bestOffer.isOfficial &&
    (bestOffer.identityConfidence === 'AMBIGUOUS' || isUncorroboratedDeepKeyshop)
  );
  const verifyReason = bestOffer?.identityConfidence === 'AMBIGUOUS'
    ? 'Unverified edition or product match from a keyshop source — confirm Steam AppID, edition, and region before buying.'
    : 'Keyshop price is >50% below the official/MSRP reference with only 1 source — confirm edition, region, and checkout fees before buying.';

  return (
    <div style={{
      background: adviceBg,
      border: `1px solid ${adviceColor}44`,
      borderRadius: 'var(--radius-lg)',
      padding: 20,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 16
    }}>
      <div style={{ flex: '1 1 340px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span 
            className="advice-decision-badge"
            style={{ background: adviceColor, color: '#0a0b0e' }}
          >
            {advice.decision === 'BUY' && <Sparkles size={13} />}
            {advice.decision === 'FAIR' && <Scale size={13} />}
            {advice.decision === 'WAIT' && <Clock size={13} />}
            <span>{advice.decision}</span>
          </span>

          {verdictConfig && (
            <span
              style={{
                background: `${verdictConfig.color}22`,
                color: verdictConfig.color,
                border: `1px solid ${verdictConfig.color}55`,
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm, 4px)',
                fontSize: '0.75rem',
                fontWeight: 700,
                letterSpacing: 0.3
              }}
            >
              {verdictConfig.label}
            </span>
          )}

          <span style={{ fontSize: 14, fontWeight: 700, color: adviceColor }}>
            {advice.headline}
          </span>
        </div>

        <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--ink)', margin: '6px 0', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span className="ticker-num">{formatPrice(bestOffer ? bestOffer.priceEur : game.bestPriceEur ?? game.basePriceEur)}</span>
          {(bestOffer?.isFresh === false || (game.bestIsFresh === false && !bestOffer)) && (
            <span 
              className="stale-badge"
              style={{ 
                fontSize: '0.72rem', 
                fontWeight: 700, 
                padding: '2px 7px', 
                borderRadius: 'var(--radius-sm)', 
                background: 'rgba(148, 163, 184, 0.18)', 
                color: 'var(--dim)', 
                border: '1px solid var(--line)',
                fontFamily: 'inherit'
              }}
              title="Stale fallback price (last observed >72h ago)"
            >
              Stale Price
            </span>
          )}
          {bestOffer && (bestOffer.discountPercent || 0) > 0 && (
            <span className="ticker-num" style={{ fontSize: 14, color: 'var(--dim-2)', textDecoration: 'line-through' }}>
              {formatPrice(bestOffer.originalPriceEur)}
            </span>
          )}
          {bestOffer?.rawCurrency && bestOffer.rawCurrency !== 'EUR' && bestOffer.rawPrice && (
            <span className="ticker-num" style={{ fontSize: 12, color: 'var(--dim)', fontWeight: 400 }}>
              ({bestOffer.rawPrice.toFixed(2)} {bestOffer.rawCurrency})
            </span>
          )}
        </div>

        {showVerifyWarning && (
          <div
            role="alert"
            style={{
              display: 'inline-flex',
              alignItems: 'flex-start',
              gap: 6,
              background: 'rgba(245, 158, 11, 0.16)',
              color: '#fbbf24',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              borderRadius: 'var(--radius-sm, 4px)',
              padding: '6px 10px',
              fontSize: '0.78rem',
              fontWeight: 600,
              marginTop: 4,
              marginBottom: 8
            }}
          >
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              <strong>Verify Before Buying:</strong> {verifyReason}
            </span>
          </div>
        )}

        {advice.marketDepthCaveat && (
          <div 
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(245, 158, 11, 0.15)',
              color: '#fbbf24',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              borderRadius: 'var(--radius-sm, 4px)',
              padding: '3px 8px',
              fontSize: '0.75rem',
              fontWeight: 600,
              marginTop: 4,
              marginBottom: 8
            }}
          >
            <AlertTriangle size={12} style={{ flexShrink: 0 }} />
            <span>{advice.marketDepthCaveat}</span>
          </div>
        )}

        {/* Reasoning Bullet Points */}
        <ul className="advice-reasons-list">
          {advice.reasoning.map((r, idx) => (
            <li key={idx}>
              <CheckCircle size={12} color={adviceColor} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Prominent Decision Hero Sparkline & Best Offer CTA */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, minWidth: 200 }}>
        <div style={{ background: 'rgba(10, 11, 14, 0.5)', padding: '6px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--line)' }}>
          <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--dim)', textTransform: 'uppercase', marginBottom: 2 }}>
            Price Trajectory
          </div>
          <Sparkline points={chartPoints} game={game} width={200} height={36} />
        </div>

        {bestOffer && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 12, color: 'var(--dim)', textAlign: 'right', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Best offer:</span>
              <strong style={{ color: 'var(--ink)' }}>{bestOffer.merchantName}</strong>
              <span 
                className={`store-pill ${bestOffer.isOfficial ? 'official' : 'keyshop'}`} 
                style={{ fontSize: 10, padding: '1px 5px', borderRadius: 4 }}
              >
                {bestOffer.isOfficial ? 'OFFICIAL' : 'KEYSHOP'}
              </span>
            </div>

            {bestOffer.voucherCode && (
              <button
                type="button"
                onClick={() => onCopyVoucher && onCopyVoucher(bestOffer.id, bestOffer.voucherCode!)}
                className="voucher-copy-btn"
                title="Click to copy voucher code to clipboard"
                style={{
                  background: copiedVoucherId === bestOffer.id ? 'rgba(16, 185, 129, 0.25)' : 'rgba(16, 185, 129, 0.12)',
                  border: '1px dashed #10b981',
                  color: '#10b981',
                  padding: '3px 8px',
                  borderRadius: 4,
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                {copiedVoucherId === bestOffer.id ? (
                  <>
                    <Check size={11} />
                    <span>COPIED!</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>CODE: {bestOffer.voucherCode}</span>
                  </>
                )}
              </button>
            )}

            <a
              href={bestOffer.dealUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ padding: '10px 22px', fontSize: 14 }}
            >
              <span>Go to Deal</span>
              <ExternalLink size={15} />
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
