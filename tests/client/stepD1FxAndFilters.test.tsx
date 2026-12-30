import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { Navbar } from '../../src/client/src/components/Navbar.js';
import { AdvancedFiltersDrawer } from '../../src/client/src/components/filter/AdvancedFiltersDrawer.js';
import { CurrencyProvider } from '../../src/client/src/context/CurrencyContext.js';
import { api } from '../../src/client/src/api.js';

describe('Step D1: FX status badge, extended CSV link, and accuracy filter controls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows FX: Fallback badge when exchange rate service reports fallback rates and uses extended CSV link', async () => {
    vi.spyOn(api, 'getExchangeRates').mockResolvedValue({
      base: 'EUR',
      rates: { EUR: 1, HUF: 395 },
      isFallback: true,
      lastFetchedAt: null,
      rateAgeHours: null,
    });

    render(
      <CurrencyProvider>
        <Navbar
          activeProfile={null}
          syncProgress={null}
          onOpenProfiles={() => {}}
          onOpenSources={() => {}}
          onOpenDiscord={() => {}}
          onTriggerSync={() => {}}
        />
      </CurrencyProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('FX: Fallback')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /More tools/i }));
    const csvLink = screen.getByText('Export CSV').closest('a');
    expect(csvLink).toHaveAttribute('href', '/api/export/offers.csv?extended=true');
  });

  it('shows FX: Stale badge when rates are older than 24 hours', async () => {
    vi.spyOn(api, 'getExchangeRates').mockResolvedValue({
      base: 'EUR',
      rates: { EUR: 1, HUF: 398 },
      isFallback: false,
      lastFetchedAt: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
      rateAgeHours: 36,
    });

    render(
      <CurrencyProvider>
        <Navbar
          activeProfile={null}
          syncProgress={null}
          onOpenProfiles={() => {}}
          onOpenSources={() => {}}
          onOpenDiscord={() => {}}
          onTriggerSync={() => {}}
        />
      </CurrencyProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('FX: Stale (36h)')).toBeInTheDocument();
    });
  });

  it('renders grouped accuracy, freshness, voucher, region, and DLC filter controls', () => {
    vi.spyOn(api, 'getExchangeRates').mockResolvedValue({
      base: 'EUR',
      rates: { EUR: 1, HUF: 395 },
      isFallback: false,
      lastFetchedAt: new Date().toISOString(),
      rateAgeHours: 1,
    });
    const onFilterChange = vi.fn();

    render(
      <CurrencyProvider>
        <AdvancedFiltersDrawer filters={{}} onFilterChange={onFilterChange} />
      </CurrencyProvider>
    );

    fireEvent.click(screen.getByLabelText(/Verified Steam Keys Only/i));
    expect(onFilterChange).toHaveBeenCalledWith({ verifiedOnly: true, page: 1 });

    fireEvent.click(screen.getByLabelText(/Hide Stale Offers/i));
    expect(onFilterChange).toHaveBeenCalledWith({ hideStale: true, page: 1 });

    fireEvent.click(screen.getByLabelText(/No Voucher Code Required/i));
    expect(onFilterChange).toHaveBeenCalledWith({ voucherFreeOnly: true, page: 1 });

    fireEvent.change(screen.getByLabelText(/Filter by activation region/i), { target: { value: 'EU' } });
    expect(onFilterChange).toHaveBeenCalledWith({ regionType: 'EU', page: 1 });

    fireEvent.click(screen.getByLabelText(/DLCs & Add-ons Only/i));
    expect(onFilterChange).toHaveBeenCalledWith({ dlcOnly: true, hideDlcs: false, page: 1 });
  });
});
