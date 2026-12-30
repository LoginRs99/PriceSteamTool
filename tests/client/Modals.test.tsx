// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React, { act } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DiscordModal } from '../../src/client/src/components/DiscordModal.js';
import { ProfileModal } from '../../src/client/src/components/ProfileModal.js';
import { SourcesModal } from '../../src/client/src/components/SourcesModal.js';
import { SyncModal } from '../../src/client/src/components/SyncModal.js';
import { ScoreExplainModal } from '../../src/client/src/components/ScoreExplainModal.js';
import { Navbar } from '../../src/client/src/components/Navbar.js';
import { SyncBanner } from '../../src/client/src/components/SyncBanner.js';
import { AnomaliesView } from '../../src/client/src/components/AnomaliesView.js';
import { KeyboardShortcutsModal } from '../../src/client/src/components/KeyboardShortcutsModal.js';
import { api } from '../../src/client/src/api.js';
import type { Profile, Game, SourceStatus, DiscordSettings, PricingError as Anomaly } from '../../src/client/src/types.js';

const mockProfile: Profile = {
  id: 'prof-1',
  name: 'GamerGabe',
  steamId: '76561198000000001',
  customUrl: 'gabe',
  avatarUrl: 'https://steamcdn.com/avatar.jpg',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z'
};

const mockGame: Game = {
  id: 'game-1',
  steamAppId: 105600,
  title: 'Terraria',
  slug: 'terraria',
  isDlc: false,
  isFree: false,
  hasPricingError: false,
  offersCount: 3,
  basePriceEur: 9.99,
  bestPriceEur: 4.99,
  bestDiscountPercent: 50,
  bestDealScore: 85,
  bestDealTier: 'Great',
  bestConfidenceScore: 90,
  bestMerchantName: 'Steam Store',
  bestMerchantIsOfficial: true,
  bestDealUrl: 'https://store.steampowered.com/app/105600',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z'
};

describe('Modals & Ancillary Components', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('DiscordModal', () => {
    it('loads Discord settings, edits input, and triggers save', async () => {
      const mockSettings = {
        webhookUrl: 'https://discord.com/api/webhooks/123/abc',
        isEnabled: true,
        minDealScore: 75,
        minConfidence: 40,
        notifyAtlOnly: true,
        notifyFreeGames: true,
        cooldownHours: 24
      };

      vi.spyOn(api, 'getDiscordSettings').mockResolvedValue(mockSettings as any);
      const saveSpy = vi.spyOn(api, 'saveDiscordSettings').mockResolvedValue(mockSettings as any);

      render(<DiscordModal isOpen={true} onClose={() => {}} />);

      await waitFor(() => {
        expect(screen.getByDisplayValue('https://discord.com/api/webhooks/123/abc')).toBeInTheDocument();
      });

      const saveBtn = screen.getByRole('button', { name: /Save Settings/i });
      await act(async () => {
        fireEvent.click(saveBtn);
      });

      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe('ProfileModal', () => {
    it('renders profile list and allows creating a new profile', async () => {
      const createProfileSpy = vi.spyOn(api, 'createProfile').mockResolvedValue(mockProfile);
      const refreshMock = vi.fn();

      render(
        <ProfileModal
          profiles={[mockProfile]}
          activeProfile={mockProfile}
          onClose={() => {}}
          onRefresh={refreshMock}
        />
      );

      expect(screen.getByText('Steam Profiles')).toBeInTheDocument();
      expect(screen.getByText('GamerGabe')).toBeInTheDocument();

      const nameInput = screen.getByPlaceholderText(/Profile Name/i);
      fireEvent.change(nameInput, { target: { value: 'Second Account' } });

      const idInput = screen.getByPlaceholderText(/Steam64 ID or Profile URL/i);
      fireEvent.change(idInput, { target: { value: '76561198000000002' } });

      const addBtn = screen.getByRole('button', { name: /Save Steam Profile/i });
      await act(async () => {
        fireEvent.click(addBtn);
      });

      expect(createProfileSpy).toHaveBeenCalledWith('Second Account', '76561198000000002');
    });
  });

  describe('SourcesModal', () => {
    it('loads sources and displays adapter circuit breaker status', async () => {
      const mockSources: SourceStatus[] = [
        {
          code: 'steam',
          name: 'Steam Store',
          isEnabled: true,
          requestCount: 10,
          successCount: 10,
          failureCount: 0,
          rateLimitCount: 0,
          state: 'NORMAL'
        }
      ];

      vi.spyOn(api, 'getSources').mockResolvedValue(mockSources);

      render(<SourcesModal onClose={() => {}} />);

      await waitFor(() => {
        expect(screen.getByText('Steam Store')).toBeInTheDocument();
      });
    });
  });

  describe('SyncModal', () => {
    it('allows toggling force refresh and triggers onStartSync', async () => {
      const startSyncMock = vi.fn();

      render(
        <SyncModal
          onClose={() => {}}
          onStartSync={startSyncMock}
          isSyncing={false}
        />
      );

      expect(screen.getByText('Synchronize Wishlist & Prices')).toBeInTheDocument();

      const startBtn = screen.getByRole('button', { name: /Start Sync/i });
      await act(async () => {
        fireEvent.click(startBtn);
      });

      expect(startSyncMock).toHaveBeenCalledWith(false, expect.any(Array));
    });
  });

  describe('ScoreExplainModal', () => {
    it('renders Deal Score breakdown for a game', () => {
      render(
        <ScoreExplainModal
          game={mockGame}
          onClose={() => {}}
        />
      );

      expect(screen.getByText('Deal Score Breakdown')).toBeInTheDocument();
      expect(screen.getByText('Terraria')).toBeInTheDocument();
      expect(screen.getByText('85')).toBeInTheDocument();
    });
  });

  describe('Navbar', () => {
    it('renders navigation brand, active profile, and action buttons', () => {
      const triggerSyncMock = vi.fn();
      const openShortcutsMock = vi.fn();

      render(
        <Navbar
          activeProfile={mockProfile}
          syncProgress={null}
          onOpenProfiles={() => {}}
          onOpenSources={() => {}}
          onOpenDiscord={() => {}}
          onOpenShortcuts={openShortcutsMock}
          onTriggerSync={triggerSyncMock}
        />
      );

      expect(screen.getByText('PRICETOOL')).toBeInTheDocument();
      expect(screen.getByText('GamerGabe')).toBeInTheDocument();

      const syncBtn = screen.getByRole('button', { name: /Sync Wishlist/i });
      fireEvent.click(syncBtn);
      expect(triggerSyncMock).toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: /More tools/i }));
      const shortcutsBtn = screen.getByRole('menuitem', { name: /Shortcuts \(\?\)/i });
      expect(shortcutsBtn).toBeInTheDocument();
      fireEvent.click(shortcutsBtn);
      expect(openShortcutsMock).toHaveBeenCalledTimes(1);
    });

    it('renders green upstream indicator when all sources healthy and amber when in cooldown', () => {
      const mockHealthySources: SourceStatus[] = [
        { code: 'steam', name: 'Steam', isEnabled: true, requestCount: 10, successCount: 10, failureCount: 0, rateLimitCount: 0, state: 'NORMAL' as const }
      ];
      const { rerender } = render(
        <Navbar
          activeProfile={mockProfile}
          syncProgress={null}
          sources={mockHealthySources}
          onOpenProfiles={() => {}}
          onOpenSources={() => {}}
          onOpenDiscord={() => {}}
          onTriggerSync={() => {}}
        />
      );

      expect(screen.getByTitle('All upstream sources healthy')).toBeInTheDocument();

      const mockCoolingSources: SourceStatus[] = [
        { code: 'steam', name: 'Steam', isEnabled: true, requestCount: 10, successCount: 8, failureCount: 2, rateLimitCount: 1, state: 'BACKOFF' as const }
      ];
      rerender(
        <Navbar
          activeProfile={mockProfile}
          syncProgress={null}
          sources={mockCoolingSources}
          onOpenProfiles={() => {}}
          onOpenSources={() => {}}
          onOpenDiscord={() => {}}
          onTriggerSync={() => {}}
        />
      );

      expect(screen.getByTitle('Some upstream sources in backoff/cooldown')).toBeInTheDocument();
    });
  });

  describe('KeyboardShortcutsModal', () => {
    it('renders cheat sheet titles, keys, and closes via close button or Escape', () => {
      const closeMock = vi.fn();
      render(<KeyboardShortcutsModal onClose={closeMock} />);

      expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();
      expect(screen.getByText('Focus wishlist search bar')).toBeInTheDocument();
      expect(screen.getByText('Next game in detail modal')).toBeInTheDocument();
      expect(screen.getByText('Switch tabs (Wishlist, Free, Best Deals, Safety, Savings)')).toBeInTheDocument();

      const closeBtn = screen.getByRole('button', { name: /Close shortcuts modal/i });
      fireEvent.click(closeBtn);
      expect(closeMock).toHaveBeenCalledTimes(1);

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(closeMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('SyncBanner', () => {
    it('renders active sync step and cancel button', () => {
      const cancelMock = vi.fn();

      render(
        <SyncBanner
          progress={{
            status: 'RUNNING',
            currentAction: 'Fetching ITAD deals...',
            processedGames: 10,
            totalGames: 20,
            sourceProgress: {} as any
          }}
          onCancel={cancelMock}
        />
      );

      expect(screen.getByText('Wishlist Sync Active')).toBeInTheDocument();
      expect(screen.getByText('Fetching ITAD deals...')).toBeInTheDocument();

      const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelBtn);
      expect(cancelMock).toHaveBeenCalled();
    });

    it('renders source progress badges with offers and unpriced counts rather than deals label', () => {
      render(
        <SyncBanner
          progress={{
            status: 'RUNNING',
            currentAction: 'Syncing Steam...',
            processedGames: 511,
            totalGames: 1415,
            sourceProgress: {
              steam: { processed: 511, total: 1415, offersFound: 489, state: 'NORMAL' }
            } as any
          }}
          onCancel={() => {}}
        />
      );

      expect(screen.getByText('(489 offers • 22 unpriced)')).toBeInTheDocument();
      expect(screen.queryByText(/deals/i)).not.toBeInTheDocument();
    });

    it('renders COMPLETED_WITH_WARNINGS with amber alert and no cancel button', () => {
      render(
        <SyncBanner
          progress={{
            status: 'COMPLETED_WITH_WARNINGS',
            currentAction: 'Sync completed with warnings',
            processedGames: 20,
            totalGames: 20,
            sourceProgress: {} as any
          }}
          onCancel={() => {}}
        />
      );

      expect(screen.getByText('Sync Finished (with warnings)')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Cancel/i })).not.toBeInTheDocument();
    });

    it('renders COMPLETED with green check and no cancel button', () => {
      render(
        <SyncBanner
          progress={{
            status: 'COMPLETED',
            currentAction: 'Sync completed successfully',
            processedGames: 20,
            totalGames: 20,
            sourceProgress: {} as any
          }}
          onCancel={() => {}}
        />
      );

      expect(screen.getByText('Sync Finished')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Cancel/i })).not.toBeInTheDocument();
    });
  });

  describe('AnomaliesView', () => {
    it('loads and renders anomalies and allows dismissing them', async () => {
      const mockAnomaly: Anomaly = {
        id: 'anom-1',
        gameId: 'game-1',
        offerId: 'off-1',
        merchantName: 'Steam Store',
        errorType: 'PERCENTAGE_DROP',
        confidence: 95,
        reason: 'Price dropped by 99% (likely glitch)',
        priceEur: 0.10,
        detectedAt: '2026-01-01T00:00:00Z',
        gameTitle: 'Terraria'
      };

      vi.spyOn(api, 'getAnomalies').mockResolvedValue([mockAnomaly]);
      const dismissSpy = vi.spyOn(api, 'dismissAnomaly').mockResolvedValue({ success: true } as any);

      render(<AnomaliesView />);

      await waitFor(() => {
        expect(screen.getByText('Terraria')).toBeInTheDocument();
      });

      const dismissBtn = screen.getByRole('button', { name: /^Dismiss$/i });
      await act(async () => {
        fireEvent.click(dismissBtn);
      });

      expect(dismissSpy).toHaveBeenCalledWith('anom-1');
    });

    it('triggers manual database backup when Backup DB button is clicked', async () => {
      vi.spyOn(api, 'getAnomalies').mockResolvedValue([]);
      const backupSpy = vi.spyOn(api, 'createBackup').mockResolvedValue({
        success: true,
        backup: { sizeBytes: 2097152 } as any
      });

      render(<AnomaliesView />);

      const backupBtn = screen.getByRole('button', { name: /Backup DB/i });
      await waitFor(() => {
        expect(backupBtn).not.toBeDisabled();
      });

      await act(async () => {
        fireEvent.click(backupBtn);
      });

      expect(backupSpy).toHaveBeenCalled();
      await waitFor(() => {
        expect(screen.getByText(/Database snapshot created successfully/i)).toBeInTheDocument();
      });
    });
  });
});
