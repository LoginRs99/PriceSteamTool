import React, { useState } from 'react';
import type { Offer } from '../../types.js';
import { isRecordDropEvent, formatObservedAgo } from '../../utils/priceEvents.js';
import {
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Clock,
  EyeOff,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ExternalLink
} from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext.js';

interface OffersTableProps {
  offers: Offer[];
  copiedVoucherId: string | null;
  onCopyVoucher: (offerId: string, voucherCode: string) => void;
  onRecordPurchase?: (offer: Offer) => void;
  onToggleOfferValidity?: (offer: Offer, isValid: boolean) => void;
  recordedOfferId?: string | null;
}

export const OffersTable: React.FC<OffersTableProps> = ({
  offers,
  copiedVoucherId,
  onCopyVoucher,
  onRecordPurchase,
  onToggleOfferValidity,
  recordedOfferId
}) => {
  const { formatPrice } = useCurrency();
  const [showExpired, setShowExpired] = useState(false);
  const [storeFilter, setStoreFilter] = useState<'ALL' | 'OFFICIAL' | 'KEYSHOP'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filter by store type
  const filterByStore = (list: Offer[]) => {
    if (storeFilter === 'OFFICIAL') return list.filter(o => o.isOfficial);
    if (storeFilter === 'KEYSHOP') return list.filter(o => !o.isOfficial);
    return [...list];
  };

  const currentFilteredOffers = filterByStore(offers);
  const currentActive = currentFilteredOffers.filter(o => o.isValid !== false && o.isFresh !== false);
  const currentValid = currentFilteredOffers.filter(o => o.isValid !== false);
  const currentExpired = currentFilteredOffers.filter(o => o.isValid === false || o.isFresh === false);

  const displayActive = (
    currentActive.length > 0
      ? currentActive
      : currentValid.length > 0
        ? currentValid
        : currentFilteredOffers
  ).slice().sort((a, b) => a.priceEur - b.priceEur);

  const displayExpired = (
    currentActive.length > 0
      ? currentExpired
      : currentValid.length > 0
        ? currentFilteredOffers.filter(o => o.isValid === false)
        : []
  ).slice().sort((a, b) => a.priceEur - b.priceEur);

  const bestOffer = displayActive[0] || offers.find(o => o.isValid !== false) || offers[0];
  const lowestPrice = bestOffer ? bestOffer.priceEur : 0;

  const renderOfferRows = (offerList: Offer[], isExpiredSection = false) => {
    return offerList.map(offer => {
      const score = offer.dealScore ?? 0;
      const tier = offer.dealTier || 'Fair';
      const scoreColor =
        tier === 'Exceptional' ? 'var(--accent-purple)' :
        tier === 'Great' ? 'var(--down)' :
        tier === 'Good' ? 'var(--accent-blue)' :
        'var(--dim)';

      const isCompetitivePrice = lowestPrice > 0 && offer.priceEur <= lowestPrice * 1.03;
      const isAtAtl = isRecordDropEvent(offer.priceEvent) && (Boolean(offer.isBestDeal) || isCompetitivePrice);
      const isMegaDrop = offer.priceEvent === 'EXTREME_DROP' && (Boolean(offer.isBestDeal) || isCompetitivePrice);
      const isMajorDrop = offer.priceEvent === 'MAJOR_DROP' && (Boolean(offer.isBestDeal) || isCompetitivePrice);
      const isExpanded = expandedId === offer.id;

      const readableAnomalyReason = offer.pricingErrorReason
        ? (offer.pricingErrorReason.includes('High Risk') || offer.pricingErrorReason.includes('Unconfirmed')
            ? 'Unverified outlier price (Flagged in Data Safety)'
            : offer.pricingErrorReason)
        : 'Flagged outlier price';

      const observedAgo = formatObservedAgo(offer.lastObservedAt || offer.fetchedAt);
      const metaParts: string[] = [];
      metaParts.push(offer.productType?.replace('_', ' ') || 'Game');
      if (offer.regionType) {
        metaParts.push(
          offer.activationPlatform && offer.activationPlatform !== 'steam'
            ? `${offer.regionType} · ${offer.activationPlatform.toUpperCase()}`
            : offer.regionType
        );
      } else if (offer.activationPlatform && offer.activationPlatform !== 'steam') {
        metaParts.push(offer.activationPlatform.toUpperCase());
      }
      if (observedAgo) metaParts.push(`Updated ${observedAgo}`);

      const showEdition = Boolean(
        (offer.editionKey && offer.editionKey !== 'standard') ||
        offer.identityConfidence === 'AMBIGUOUS'
      );

      return (
        <div
          key={offer.id}
          className={`offer-row${offer.isBestDeal ? ' offer-row-best' : ''}${isExpiredSection ? ' offer-row-expired' : ''}`}
        >
          <div className="offer-row-main">
            {/* Left: Store name, trust badge, concise metadata */}
            <div className="offer-row-left">
              <div className="offer-row-title">
                <span className="offer-merchant-name">{offer.merchantName}</span>
                {offer.isOfficial ? (
                  <span title="Official Authorized Retailer — guaranteed final price, VAT & fees included" style={{ display: 'inline-flex', alignItems: 'center' }}>
                    <ShieldCheck size={14} color="var(--down)" aria-label="Official store" />
                  </span>
                ) : (
                  <span
                    className="offer-keyshop-pill"
                    title="Keyshop marketplace listing price (excludes checkout fees or VAT)"
                  >
                    Keyshop
                  </span>
                )}
                {Boolean(offer.isBestDeal) && (
                  <span className="offer-flag offer-flag-best">⭐ BEST OFFER</span>
                )}
                {isAtAtl && (
                  <span className="ticker-flag ticker-flag-atl" style={{ fontSize: 10, padding: '1px 5px' }}>
                    🏆 ALL-TIME LOW
                  </span>
                )}
                {isMegaDrop && (
                  <span className="offer-flag offer-flag-mega">🔥 MEGA DEAL</span>
                )}
                {isMajorDrop && (
                  <span className="offer-flag offer-flag-major">✨ MAJOR DROP</span>
                )}
                {offer.isLikelyPricingError && (
                  <span className="ticker-flag ticker-flag-up" style={{ fontSize: 10, padding: '1px 5px', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <AlertTriangle size={10} aria-hidden="true" /> HIGH RISK
                  </span>
                )}
              </div>

              <div className="offer-row-meta">
                <span>{metaParts.join(' · ')}</span>
                {showEdition && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      style={{
                        color: offer.identityConfidence === 'AMBIGUOUS' ? '#fbbf24' : 'var(--dim)',
                        fontWeight: 600,
                      }}
                      title={offer.identityConfidence === 'AMBIGUOUS' ? 'Edition or package identity is unverified by upstream source' : undefined}
                    >
                      {offer.editionName || offer.editionKey}
                    </span>
                  </>
                )}
                {offer.isFresh === false && (
                  <span
                    className="stale-badge"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '0 4px',
                      borderRadius: 3,
                      background: 'rgba(148, 163, 184, 0.16)',
                      color: 'var(--dim)',
                      border: '1px solid var(--line)',
                      marginLeft: 4
                    }}
                    title="Stale fallback price (last observed >72h ago)"
                  >
                    Stale
                  </span>
                )}
              </div>

              {offer.isLikelyPricingError && (
                <div style={{ fontSize: 11, color: 'var(--up)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                  <AlertTriangle size={11} aria-hidden="true" />
                  <span>{readableAnomalyReason}</span>
                </div>
              )}

              {offer.voucherCode && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                  <button
                    type="button"
                    onClick={() => onCopyVoucher(offer.id, offer.voucherCode!)}
                    className="voucher-copy-btn"
                    title={offer.voucherTerms ? `Click to copy voucher code (${offer.voucherTerms})` : 'Click to copy voucher code to clipboard'}
                    style={{
                      background: copiedVoucherId === offer.id ? 'rgba(16, 185, 129, 0.25)' : 'rgba(16, 185, 129, 0.12)',
                      border: '1px dashed #10b981',
                      color: '#10b981',
                      padding: '1px 6px',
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
                    {copiedVoucherId === offer.id ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedVoucherId === offer.id ? 'COPIED!' : offer.voucherCode}</span>
                  </button>
                  {offer.voucherTerms && (
                    <span style={{ fontSize: 10, color: 'var(--dim-2)' }}>{offer.voucherTerms}</span>
                  )}
                </div>
              )}
            </div>

            {/* Right: Price + compact action buttons */}
            <div className="offer-row-right">
              <div className="offer-price-col">
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 6 }}>
                  {(offer.discountPercent || 0) > 0 && (
                    <span className="ticker-num" style={{ fontSize: 11, fontWeight: 700, color: 'var(--down)' }}>
                      -{offer.discountPercent}%
                    </span>
                  )}
                  <span className="offer-price ticker-num">{formatPrice(offer.priceEur)}</span>
                </div>
                {!offer.isOfficial && (
                  <span
                    title="Keyshop listing price excludes checkout fees (payment processing, service fees, or VAT may apply at checkout)."
                    style={{ fontSize: 10, color: 'var(--dim-2)', cursor: 'help' }}
                  >
                    excl. checkout fees
                  </span>
                )}
              </div>

              <div className="offer-actions">
                <a
                  href={offer.dealUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  style={{ padding: '5px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <span>Buy</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </a>

                {onRecordPurchase && (
                  <button
                    type="button"
                    className="offer-icon-btn"
                    style={{ color: recordedOfferId === offer.id ? '#10b981' : '#34d399' }}
                    onClick={() => onRecordPurchase(offer)}
                    title={recordedOfferId === offer.id ? 'Recorded!' : 'I bought it at this price'}
                    aria-label={recordedOfferId === offer.id ? 'Purchase recorded' : `Mark ${offer.merchantName} offer as bought`}
                  >
                    <Check size={14} aria-hidden="true" />
                  </button>
                )}

                {onToggleOfferValidity && (
                  <button
                    type="button"
                    className="offer-icon-btn"
                    onClick={() => onToggleOfferValidity(offer, offer.isValid === false)}
                    title={offer.isValid === false ? 'Restore this offer so it can be ranked again' : 'Hide this wrong or unbuyable offer and recompute best deal'}
                    aria-label={offer.isValid === false ? `Restore ${offer.merchantName} offer` : `Hide ${offer.merchantName} offer`}
                  >
                    {offer.isValid === false ? <RotateCcw size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
                  </button>
                )}

                <button
                  type="button"
                  className="offer-icon-btn"
                  onClick={() => setExpandedId(isExpanded ? null : offer.id)}
                  title={isExpanded ? 'Hide offer details' : 'Show Deal Score, sources & raw currency'}
                  aria-label={isExpanded ? 'Hide offer details' : 'Show offer details'}
                  aria-expanded={isExpanded}
                >
                  {isExpanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>

          {isExpanded && (
            <div className="offer-row-details">
              <div>
                <span style={{ color: 'var(--dim-2)' }}>Score: </span>
                {offer.isLikelyPricingError ? (
                  <span style={{ color: '#f87171', fontWeight: 700 }}>⚡ GLITCH</span>
                ) : score > 0 ? (
                  <span className="ticker-num" style={{ color: scoreColor, fontWeight: 700 }}>
                    {score} · {tier === 'Exceptional' ? 'Mega Deal' : tier === 'Great' ? 'Great Deal' : tier === 'Good' ? 'Good Deal' : tier}
                  </span>
                ) : (
                  <span>—</span>
                )}
              </div>

              {offer.rawCurrency && offer.rawCurrency !== 'EUR' && offer.rawPrice != null && (
                <div className="ticker-num">
                  <span style={{ color: 'var(--dim-2)' }}>Raw: </span>
                  {offer.rawPrice.toFixed(2)} {offer.rawCurrency}
                </div>
              )}

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--dim-2)' }}>Sources:</span>
                {offer.sources.map(s => (
                  <span key={s} className="offer-source-chip">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h4 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
            Available Offers ({displayActive.length})
          </h4>

          <div className="timeframe-selector" style={{ fontSize: 11 }}>
            <button
              type="button"
              className={`timeframe-btn ${storeFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStoreFilter('ALL')}
            >
              All
            </button>
            <button
              type="button"
              className={`timeframe-btn ${storeFilter === 'OFFICIAL' ? 'active' : ''}`}
              onClick={() => setStoreFilter('OFFICIAL')}
            >
              Official
            </button>
            <button
              type="button"
              className={`timeframe-btn ${storeFilter === 'KEYSHOP' ? 'active' : ''}`}
              onClick={() => setStoreFilter('KEYSHOP')}
            >
              Keyshops
            </button>
          </div>
        </div>

        {displayExpired.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowExpired(!showExpired)}
            style={{ fontSize: 11, padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            title="Toggle previous prices from earlier syncs that are no longer available in stores"
          >
            <Clock size={12} aria-hidden="true" />
            <span>{showExpired ? 'Hide Expired' : `Show Expired (${displayExpired.length})`}</span>
          </button>
        )}
      </div>

      {displayActive.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No offers currently recorded for this game. Run a sync to fetch prices.</p>
      ) : (
        <div className="offer-list">
          {renderOfferRows(displayActive, false)}
        </div>
      )}

      {showExpired && displayExpired.length > 0 && (
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px dashed var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <Clock size={14} color="var(--dim)" aria-hidden="true" />
            <h5 style={{ fontSize: 13, fontWeight: 700, color: 'var(--dim)', margin: 0 }}>
              Expired / Out-of-Stock Prices ({displayExpired.length})
            </h5>
          </div>
          <p style={{ fontSize: 12, color: 'var(--dim-2)', marginBottom: 10 }}>
            These prices were observed on earlier syncs, but are no longer active or in stock in stores.
          </p>
          <div className="offer-list">
            {renderOfferRows(displayExpired, true)}
          </div>
        </div>
      )}
    </div>
  );
};
