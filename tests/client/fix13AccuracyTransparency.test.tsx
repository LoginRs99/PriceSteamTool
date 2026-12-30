import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { OffersTable } from '../../src/client/src/components/detail/OffersTable.js';
import { CurrencyProvider } from '../../src/client/src/context/CurrencyContext.js';
import type { Offer } from '../../src/client/src/types.js';

describe('Fix 13: UI transparency for observation timestamp, edition, platform, and voucher terms', () => {
  it('renders observation timestamp, non-steam platform, unverified edition, and voucher terms', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const offers: Offer[] = [
      {
        id: 'off-1',
        gameId: 'g-1',
        merchantId: 'm-1',
        merchantName: 'Eneba',
        merchantCode: 'eneba',
        isOfficial: false,
        productType: 'STEAM_KEY',
        regionType: 'EU',
        priceEur: 9.99,
        discountPercent: 50,
        voucherCode: 'SAVE10',
        voucherTerms: 'Min order €15',
        dealUrl: 'https://www.eneba.com/test',
        isBestDeal: true,
        isFresh: true,
        isValid: true,
        priceEvent: 'NONE',
        isLikelyPricingError: false,
        sources: ['nexarda'],
        sourceAgreementCount: 1,
        editionKey: 'deluxe',
        editionName: 'Deluxe Edition',
        identityConfidence: 'AMBIGUOUS',
        activationPlatform: 'unknown',
        fetchedAt: twoHoursAgo,
        lastObservedAt: twoHoursAgo,
        createdAt: twoHoursAgo,
        updatedAt: twoHoursAgo,
      },
    ];

    render(
      <CurrencyProvider>
        <OffersTable offers={offers} copiedVoucherId={null} onCopyVoucher={() => {}} />
      </CurrencyProvider>
    );

    expect(screen.getByText(/Updated 2h ago/)).toBeInTheDocument();
    expect(screen.getByText(/UNKNOWN/)).toBeInTheDocument();
    expect(screen.getByText('Deluxe Edition')).toBeInTheDocument();
    expect(screen.getByText('Min order €15')).toBeInTheDocument();
  });
});
