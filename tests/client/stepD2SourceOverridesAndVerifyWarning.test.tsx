import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { SourceMatchesPanel } from '../../src/client/src/components/detail/SourceMatchesPanel.js';
import { OffersTable } from '../../src/client/src/components/detail/OffersTable.js';
import { DecisionHero } from '../../src/client/src/components/detail/DecisionHero.js';
import { CurrencyProvider } from '../../src/client/src/context/CurrencyContext.js';
import { api } from '../../src/client/src/api.js';
import type { Game, Offer } from '../../src/client/src/types.js';

function makeOffer(overrides: Partial<Offer> = {}): Offer {
  const now = new Date().toISOString();
  return {
    id: 'off-1',
    gameId: 'g-1',
    merchantId: 'm-1',
    merchantName: 'Eneba',
    merchantCode: 'eneba',
    isOfficial: false,
    productType: 'STEAM_KEY',
    regionType: 'EU',
    priceEur: 9.99,
    discountPercent: 75,
    dealUrl: 'https://www.eneba.com/test',
    isBestDeal: true,
    isFresh: true,
    isValid: true,
    priceEvent: 'NONE',
    isLikelyPricingError: false,
    sources: ['nexarda'],
    sourceAgreementCount: 1,
    editionKey: 'standard',
    editionName: 'Standard Edition',
    identityConfidence: 'CONFIDENT',
    activationPlatform: 'steam',
    fetchedAt: now,
    lastObservedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeGame(overrides: Partial<Game> = {}): Game {
  const now = new Date().toISOString();
  return {
    id: 'g-1',
    steamAppId: 123456,
    title: 'Screamer',
    slug: 'screamer',
    isDlc: false,
    isFree: false,
    basePriceEur: 39.99,
    hasPricingError: false,
    offersCount: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Step D2: SourceMatchesPanel, Hide Offer, excl. checkout fees, and Verify Before Buying', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('SourceMatchesPanel lists IDs, searches NEXARDA candidates, selects a match, and disables a source', async () => {
    vi.spyOn(api, 'getSourceOverrides').mockResolvedValue({
      gameId: 'g-1',
      steamAppId: 123456,
      itadId: 'itad-abc',
      nexardaId: 100,
      overrides: [],
    });
    vi.spyOn(api, 'searchNexardaCandidates').mockResolvedValue({
      query: 'Screamer',
      candidates: [
        { id: 100, name: 'Screamer', releaseYear: 1995 },
        { id: 999, name: 'Screamer', releaseYear: 2026 },
      ],
    });
    const setOverrideSpy = vi.spyOn(api, 'setSourceOverride').mockResolvedValue({
      success: true,
      override: {
        gameId: 'g-1',
        sourceCode: 'nexarda',
        externalId: '999',
        isDisabled: false,
        updatedAt: new Date().toISOString(),
      },
      invalidatedCount: 1,
      offers: [],
    });
    const onChanged = vi.fn();

    render(<SourceMatchesPanel gameId="g-1" gameTitle="Screamer" onChanged={onChanged} />);

    // Expand collapsible panel
    fireEvent.click(screen.getByRole('button', { name: /Source Matches & Manual Overrides/i }));

    await waitFor(() => {
      expect(screen.getByText('ID: 100')).toBeInTheDocument();
      expect(screen.getByText('ID: itad-abc')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Find NEXARDA Match/i }));

    await waitFor(() => {
      expect(screen.getByText('(2026)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Use match & reload/i }));

    await waitFor(() => {
      expect(setOverrideSpy).toHaveBeenCalledWith('g-1', expect.objectContaining({
        sourceCode: 'nexarda',
        externalId: '999',
        invalidateExisting: true,
        reload: true,
      }));
      expect(onChanged).toHaveBeenCalled();
    });
  });

  it('OffersTable labels keyshop fees as excl. checkout fees and wires Hide button', () => {
    vi.spyOn(api, 'getExchangeRates').mockResolvedValue({ base: 'EUR', rates: { EUR: 1 } });
    const onToggleOfferValidity = vi.fn();
    const offer = makeOffer();

    render(
      <CurrencyProvider>
        <OffersTable
          offers={[offer]}
          copiedVoucherId={null}
          onCopyVoucher={() => {}}
          onToggleOfferValidity={onToggleOfferValidity}
        />
      </CurrencyProvider>
    );

    expect(screen.getByText('excl. checkout fees')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hide/i }));
    expect(onToggleOfferValidity).toHaveBeenCalledWith(offer, false);
  });

  it('DecisionHero shows Verify Before Buying for ambiguous or uncorroborated deep keyshop offers only', () => {
    vi.spyOn(api, 'getExchangeRates').mockResolvedValue({ base: 'EUR', rates: { EUR: 1 } });

    const { rerender } = render(
      <CurrencyProvider>
        <DecisionHero
          game={makeGame({ basePriceEur: 39.99 })}
          bestOffer={makeOffer({ priceEur: 9.99, isOfficial: false, sourceAgreementCount: 1 })}
          officialReferenceEur={39.99}
        />
      </CurrencyProvider>
    );
    expect(screen.getByText(/Verify Before Buying:/i)).toBeInTheDocument();

    rerender(
      <CurrencyProvider>
        <DecisionHero
          game={makeGame({ basePriceEur: 39.99 })}
          bestOffer={makeOffer({ priceEur: 9.99, isOfficial: true, sourceAgreementCount: 1 })}
          officialReferenceEur={39.99}
        />
      </CurrencyProvider>
    );
    expect(screen.queryByText(/Verify Before Buying:/i)).not.toBeInTheDocument();
  });
});
