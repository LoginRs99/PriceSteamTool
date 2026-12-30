import { analyzeDiscountCycle } from '../domain/actionSignal/saleCycle.js';
import { getGameSubscriptions } from '../domain/subscriptions.js';
import type Database from 'better-sqlite3';
import { BEST_DEAL_RECOMPUTE_ALL_SQL } from './core.js';
import { calculateSteamDbRating } from '../domain/rating.js';
import { detectPriceEvent } from '../domain/pricingError/priceEvents.js';

export interface Migration {
  name: string;
  up: (db: Database.Database) => void;
}

export const MIGRATIONS: Migration[] = [
  {
    name: '001_add_offers_risk_and_price_event_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE offers ADD COLUMN price_event TEXT NOT NULL DEFAULT 'NONE'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN risk_level TEXT NOT NULL DEFAULT 'SAFE'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN risk_score REAL NOT NULL DEFAULT 0.0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN risk_flags TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN evaluation_confidence REAL NOT NULL DEFAULT 1.0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '002_add_offers_raw_price_and_observation_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE offers ADD COLUMN raw_price REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN raw_currency TEXT DEFAULT 'EUR'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN raw_original_price REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN last_observed_at TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '003_add_offers_anomaly_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE offers ADD COLUMN is_anomaly INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN anomaly_score REAL NOT NULL DEFAULT 0.0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE offers ADD COLUMN anomaly_reason TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '004_add_source_observations_and_price_history_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE source_observations ADD COLUMN observed_raw_price REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE source_observations ADD COLUMN observed_currency TEXT DEFAULT 'EUR'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE price_history ADD COLUMN price_event TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE price_history ADD COLUMN deal_score INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '005_create_offers_indexes',
    up: (db) => {
      db.exec("CREATE INDEX IF NOT EXISTS idx_offers_risk_level ON offers(risk_level)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_offers_price_event ON offers(price_event)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_offers_game_valid_price ON offers(game_id, is_valid, price_eur)");
    }
  },
  {
    name: '006_add_games_statistical_deal_score_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE games ADD COLUMN typical_sale_median_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN typical_sale_q1_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN typical_sale_q3_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN typical_sale_sample_count INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN typical_sale_low_confidence INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN low_90d_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN low_1y_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN atl_is_confirmed INTEGER DEFAULT 1"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN atl_is_single_source_low INTEGER DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN price_tracking_first_observed_at TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN best_offer_source_count INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN deal_score_stats_updated_at TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '007_add_allkeyshop_and_target_price_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE games ADD COLUMN allkeyshop_last_checked_at TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN allkeyshop_check_interval_hours INTEGER DEFAULT 24"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN allkeyshop_unchanged_streak INTEGER DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN allkeyshop_last_price_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE wishlist_entries ADD COLUMN target_price_eur REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '008_cleanup_legacy_non_steam_offers',
    up: (db) => {
      db.exec(`
        DELETE FROM offers WHERE merchant_id IN (
          SELECT id FROM merchants WHERE 
            LOWER(name) LIKE '%gog%' OR 
            LOWER(name) LIKE '%epic games%' OR 
            LOWER(name) LIKE '%origin%' OR 
            LOWER(name) LIKE '%uplay%' OR 
            LOWER(name) LIKE '%ubisoft store%' OR 
            LOWER(name) LIKE '%blizzard%' OR 
            LOWER(name) LIKE '%battle.net%'
        );
      `);
      db.exec(BEST_DEAL_RECOMPUTE_ALL_SQL);
    }
  },
  {
    name: '009_cleanup_borderlands_mismatch_offers',
    up: (db) => {
      db.exec(`
        DELETE FROM offers WHERE id IN (
          SELECT o.id FROM offers o
          JOIN games g ON o.game_id = g.id
          WHERE (LOWER(o.deal_url) LIKE '%borderlands%' AND LOWER(g.title) NOT LIKE '%borderlands%')
             OR (o.merchant_id IN (SELECT id FROM merchants WHERE LOWER(code) IN ('allkeyshop', 'allkeyshopbest', 'kinguin') AND LOWER(g.title) NOT LIKE '%borderlands%'))
        );
      `);
      db.exec(BEST_DEAL_RECOMPUTE_ALL_SQL);
    }
  },
  {
    name: '010_cleanup_orphaned_offers',
    up: (db) => {
      db.exec(`
        DELETE FROM offers WHERE id NOT IN (SELECT DISTINCT offer_id FROM source_observations);
      `);
      db.exec(BEST_DEAL_RECOMPUTE_ALL_SQL);
    }
  },
  {
    name: '011_add_price_history_currency_and_fx_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE price_history ADD COLUMN raw_price REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE price_history ADD COLUMN raw_currency TEXT DEFAULT 'EUR'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE price_history ADD COLUMN fx_rate REAL DEFAULT 1.0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '012_add_price_history_anomaly_and_source_cooldown_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE price_history ADD COLUMN is_anomaly INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE price_history ADD COLUMN risk_level TEXT NOT NULL DEFAULT 'SAFE'"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE sources ADD COLUMN consecutive_failures INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE sources ADD COLUMN consecutive_rate_limits INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_trusted ON price_history(game_id, is_anomaly, risk_level)");
    }
  },
  {
    name: '013_add_foreign_key_and_lookup_indexes',
    up: (db) => {
      db.exec("CREATE INDEX IF NOT EXISTS idx_offers_merchant_id ON offers(merchant_id)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_merchant ON price_history(merchant_id)");
      db.exec("CREATE INDEX IF NOT EXISTS idx_wishlist_game_id ON wishlist_entries(game_id)");
    }
  },
  {
    name: '014_purge_false_high_risk_and_recompute_deals',
    up: (db) => {
      // 1. Reset offers that were falsely flagged as HIGH risk due to price increases or high prices
      try {
        db.exec(`
          UPDATE offers
          SET risk_level = 'SAFE',
              risk_score = 0.0,
              is_anomaly = 0,
              anomaly_score = 0.0,
              anomaly_reason = NULL
          WHERE risk_level = 'HIGH'
            AND (price_event = 'PRICE_INCREASE' OR price_eur >= 10.0 OR (original_price_eur IS NOT NULL AND price_eur >= original_price_eur));
        `);
      } catch {}

      // 2. Resolve/dismiss corresponding false active anomaly records
      try {
        db.exec(`
          UPDATE anomalies
          SET is_dismissed = 1
          WHERE offer_id IN (
            SELECT id FROM offers WHERE risk_level != 'HIGH' AND is_anomaly = 0
          ) AND is_dismissed = 0;
        `);
      } catch {}

      // 3. Recompute best deal assignment across all games
      try {
        db.exec(BEST_DEAL_RECOMPUTE_ALL_SQL);
      } catch {}
    }
  },
  {
    name: '015_add_steam_review_columns',
    up: (db) => {
      try { db.exec("ALTER TABLE games ADD COLUMN steam_review_desc TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN steam_review_percent INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN steam_review_total TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
    }
  },
  {
    name: '016_add_family_sharing_support',
    up: (db) => {
      try { db.exec("ALTER TABLE profiles ADD COLUMN is_family INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      db.exec(`
        CREATE TABLE IF NOT EXISTS family_owned_apps (
          profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
          steam_app_id INTEGER NOT NULL,
          synced_at TEXT NOT NULL,
          PRIMARY KEY (profile_id, steam_app_id)
        );
        CREATE INDEX IF NOT EXISTS idx_family_owned_apps_app_id ON family_owned_apps(steam_app_id);
      `);
    }
  },
  {
    name: '017_add_steamdb_and_metacritic_ratings',
    up: (db) => {
      try { db.exec("ALTER TABLE games ADD COLUMN steamdb_rating REAL"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN metacritic_score INTEGER"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }
      try { db.exec("ALTER TABLE games ADD COLUMN metacritic_url TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) throw e; }

      try {
        const games = db.prepare(`
          SELECT id, steam_review_percent, steam_review_total 
          FROM games 
          WHERE steam_review_percent IS NOT NULL AND steam_review_total IS NOT NULL
        `).all() as Array<{ id: string; steam_review_percent: number; steam_review_total: string }>;

        const updateStmt = db.prepare(`UPDATE games SET steamdb_rating = ? WHERE id = ?`);
        for (const g of games) {
          const rating = calculateSteamDbRating(g.steam_review_percent, g.steam_review_total);
          if (rating !== undefined) {
            updateStmt.run(rating, g.id);
          }
        }
      } catch (err: any) {
        console.warn('[Migration 017] SteamDB rating backfill notice:', err?.message);
      }
    }
  },
  {
    name: '018_update_steam_cdn_image_urls',
    up: (db) => {
      try {
        db.exec(`
          UPDATE games 
          SET header_image = 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/' || steam_app_id || '/header.jpg'
          WHERE header_image IS NULL OR header_image LIKE '%cdn.akamai.steamstatic.com%' OR header_image LIKE '%capsule_sm_120%';

          UPDATE games 
          SET capsule_image = 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/' || steam_app_id || '/capsule_231x87.jpg'
          WHERE capsule_image IS NULL OR capsule_image LIKE '%cdn.akamai.steamstatic.com%';
        `);
      } catch (err: any) {
        console.warn('[Migration 018] Steam CDN image URLs update notice:', err?.message);
      }
    }
  },
  {
    name: '019_purge_false_sub_euro_glitches',
    up: (db) => {
      try {
        // 1. Reset offers that were falsely flagged as SUB_EURO_PREMIUM_GLITCH on catalog games (MSRP < 15 EUR with price >= msrp * 0.05)
        db.exec(`
          UPDATE offers
          SET risk_level = 'SAFE',
              risk_score = 0.0,
              is_anomaly = 0,
              anomaly_score = 0.0,
              anomaly_reason = NULL
          WHERE is_anomaly = 1
            AND (risk_flags LIKE '%SUB_EURO_PREMIUM_GLITCH%' OR anomaly_reason LIKE '%Sub-Euro%')
            AND game_id IN (
              SELECT id FROM games 
              WHERE (base_price_eur IS NOT NULL AND base_price_eur < 15.0 AND offers.price_eur >= base_price_eur * 0.05)
            );

          -- 2. Dismiss corresponding anomaly records
          UPDATE anomalies
          SET is_dismissed = 1
          WHERE offer_id IN (
            SELECT id FROM offers WHERE risk_level != 'HIGH' AND is_anomaly = 0
          ) AND is_dismissed = 0;

          -- 3. Recompute best deal assignment
          ${BEST_DEAL_RECOMPUTE_ALL_SQL}
        `);
      } catch (err: any) {
        console.warn('[Migration 019] Notice:', err?.message);
      }
    }
  },
  {
    name: '020_add_source_observations_offer_source_index',
    up: (db) => {
      try {
        db.exec(`
          CREATE INDEX IF NOT EXISTS idx_observations_offer_source ON source_observations(offer_id, source_code);
          UPDATE offers 
          SET deal_url = 'https://' || ltrim(deal_url, '/') 
          WHERE deal_url NOT LIKE 'http://%' AND deal_url NOT LIKE 'https://%';
        `);
      } catch (err: any) {
        console.warn('[Migration 020] Notice:', err?.message);
      }
    }
  },
  {
    name: '021_add_price_history_seeded_at',
    up: (db) => {
      try {
        db.exec("ALTER TABLE games ADD COLUMN price_history_seeded_at TEXT");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
    }
  },
  {
    name: '022_pricing_error_detector',
    up: (db) => {
      // 1. Migrate legacy anomalies table to pricing_errors via copy-then-drop
      try {
        const hasOldTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='anomalies'").get();
        if (hasOldTable) {
          try {
            db.exec(`
              CREATE TABLE IF NOT EXISTS pricing_errors (
                id TEXT PRIMARY KEY,
                game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
                offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
                error_type TEXT NOT NULL,
                confidence REAL NOT NULL,
                reason TEXT NOT NULL,
                detected_at TEXT NOT NULL,
                is_dismissed INTEGER NOT NULL DEFAULT 0
              );
            `);
          } catch (e: any) {
            console.warn('[Migration 022] pricing_errors create notice:', e?.message);
          }

          try {
            db.exec(`
              INSERT OR IGNORE INTO pricing_errors (id, game_id, offer_id, error_type, confidence, reason, detected_at, is_dismissed)
              SELECT id, game_id, offer_id, COALESCE(anomaly_type, 'PRICE_GLITCH'), COALESCE(score, 0.0), COALESCE(reason, ''), detected_at, COALESCE(is_dismissed, 0)
              FROM anomalies;
            `);
          } catch (e: any) {
            console.warn('[Migration 022] anomalies copy notice:', e?.message);
          }

          try {
            db.exec("DROP TABLE anomalies;");
          } catch (e: any) {
            console.warn('[Migration 022] anomalies drop notice:', e?.message);
          }

          try {
            db.exec(`
              CREATE VIEW IF NOT EXISTS anomalies AS 
              SELECT 
                id, 
                game_id, 
                offer_id, 
                error_type AS anomaly_type, 
                confidence AS score, 
                reason, 
                detected_at, 
                is_dismissed 
              FROM pricing_errors;
            `);
          } catch (e: any) {
            console.warn('[Migration 022] anomalies compat view notice:', e?.message);
          }

          try {
            db.exec(`
              CREATE TRIGGER IF NOT EXISTS trg_delete_anomalies INSTEAD OF DELETE ON anomalies BEGIN
                DELETE FROM pricing_errors WHERE id = OLD.id;
              END;
            `);
          } catch (e: any) {
            console.warn('[Migration 022] trg_delete_anomalies notice:', e?.message);
          }

          try {
            db.exec(`
              CREATE TRIGGER IF NOT EXISTS trg_update_anomalies INSTEAD OF UPDATE ON anomalies BEGIN
                UPDATE pricing_errors 
                SET is_dismissed = NEW.is_dismissed,
                    error_type = COALESCE(NEW.anomaly_type, error_type),
                    confidence = COALESCE(NEW.score, confidence),
                    reason = COALESCE(NEW.reason, reason),
                    detected_at = COALESCE(NEW.detected_at, detected_at)
                WHERE id = OLD.id;
              END;
            `);
          } catch (e: any) {
            console.warn('[Migration 022] trg_update_anomalies notice:', e?.message);
          }

          try {
            db.exec(`
              CREATE TRIGGER IF NOT EXISTS trg_insert_anomalies INSTEAD OF INSERT ON anomalies BEGIN
                INSERT INTO pricing_errors (id, game_id, offer_id, error_type, confidence, reason, detected_at, is_dismissed)
                VALUES (NEW.id, NEW.game_id, NEW.offer_id, NEW.anomaly_type, NEW.score, NEW.reason, NEW.detected_at, NEW.is_dismissed);
              END;
            `);
          } catch (e: any) {
            console.warn('[Migration 022] trg_insert_anomalies notice:', e?.message);
          }
        }
      } catch (err: any) {
        console.warn('[Migration 022] anomalies migration check notice:', err?.message);
      }

      // Ensure pricing_errors table structure
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS pricing_errors (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
            offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
            error_type TEXT NOT NULL,
            confidence REAL NOT NULL,
            reason TEXT NOT NULL,
            detected_at TEXT NOT NULL,
            is_dismissed INTEGER NOT NULL DEFAULT 0
          );
        `);
      } catch (err: any) {
        console.warn('[Migration 022] pricing_errors create notice:', err?.message);
      }

      // Recreate pricing_errors indexes
      try { db.exec("DROP INDEX IF EXISTS idx_anomalies_game"); } catch {}
      try { db.exec("DROP INDEX IF EXISTS idx_anomalies_dismissed"); } catch {}
      try { db.exec("CREATE INDEX IF NOT EXISTS idx_pricing_errors_game ON pricing_errors(game_id)"); } catch {}
      try { db.exec("CREATE INDEX IF NOT EXISTS idx_pricing_errors_dismissed ON pricing_errors(is_dismissed)"); } catch {}

      // 2. Add offers pricing error columns
      try { db.exec("ALTER TABLE offers ADD COLUMN is_likely_pricing_error INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) console.warn(e.message); }
      try { db.exec("ALTER TABLE offers ADD COLUMN pricing_error_confidence REAL NOT NULL DEFAULT 0.0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) console.warn(e.message); }
      try { db.exec("ALTER TABLE offers ADD COLUMN pricing_error_type TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) console.warn(e.message); }
      try { db.exec("ALTER TABLE offers ADD COLUMN pricing_error_reason TEXT"); } catch (e: any) { if (!e.message?.includes('duplicate column')) console.warn(e.message); }

      // Backfill offers columns from legacy columns
      try {
        db.exec(`
          UPDATE offers
          SET is_likely_pricing_error = CASE WHEN is_anomaly = 1 THEN 1 ELSE is_likely_pricing_error END,
              pricing_error_confidence = CASE WHEN anomaly_score > 0 THEN anomaly_score ELSE pricing_error_confidence END,
              pricing_error_reason = COALESCE(pricing_error_reason, anomaly_reason)
          WHERE is_anomaly = 1 OR anomaly_score > 0
        `);
      } catch {}

      // Drop legacy columns from offers
      try { db.exec("ALTER TABLE offers DROP COLUMN risk_level"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN risk_score"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN risk_flags"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN evaluation_confidence"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN is_anomaly"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN anomaly_score"); } catch {}
      try { db.exec("ALTER TABLE offers DROP COLUMN anomaly_reason"); } catch {}

      // Recreate offers indexes
      try { db.exec("DROP INDEX IF EXISTS idx_offers_risk_level"); } catch {}
      try { db.exec("CREATE INDEX IF NOT EXISTS idx_offers_pricing_error ON offers(is_likely_pricing_error)"); } catch {}

      // 3. Update price_history: add is_pricing_error and backfill from is_anomaly
      try { db.exec("ALTER TABLE price_history ADD COLUMN is_pricing_error INTEGER NOT NULL DEFAULT 0"); } catch (e: any) { if (!e.message?.includes('duplicate column')) console.warn(e.message); }
      try {
        db.exec(`UPDATE price_history SET is_pricing_error = COALESCE(is_anomaly, 0) WHERE is_pricing_error = 0 AND is_anomaly = 1`);
      } catch {}

      try { db.exec("ALTER TABLE price_history DROP COLUMN risk_level"); } catch {}
      try { db.exec("ALTER TABLE price_history DROP COLUMN is_anomaly"); } catch {}

      // Recreate price_history indexes
      try { db.exec("DROP INDEX IF EXISTS idx_price_history_trusted"); } catch {}
      try { db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_reliable ON price_history(game_id, is_pricing_error)"); } catch {}

      // 4. Create steam_assets table
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS steam_assets (
            steam_app_id INTEGER NOT NULL,
            asset_type TEXT NOT NULL,
            asset_url TEXT NOT NULL,
            local_path TEXT,
            last_updated_at TEXT NOT NULL,
            PRIMARY KEY (steam_app_id, asset_type)
          );
          CREATE INDEX IF NOT EXISTS idx_steam_assets_app ON steam_assets(steam_app_id);
        `);
      } catch {}
    }
  },
  {
    name: '023_drop_merchant_trust_score',
    up: (db) => {
      try {
        db.exec("ALTER TABLE merchants DROP COLUMN trust_score");
      } catch (e: any) {
        if (!e.message?.includes('no such column')) {
          console.warn('[Migration 023] merchants drop trust_score notice:', e.message);
        }
      }
    }
  },
  {
    name: '024_post_migration_indexes_and_anomalies_view',
    up: (db) => {
      // a. CREATE INDEX IF NOT EXISTS idx_offers_pricing_error ON offers(is_likely_pricing_error)
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_offers_pricing_error ON offers(is_likely_pricing_error)");
      } catch (err: any) {
        console.warn('[Migration 024] idx_offers_pricing_error notice:', err?.message);
      }

      // b. CREATE INDEX IF NOT EXISTS idx_price_history_reliable ON price_history(game_id, is_pricing_error)
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_reliable ON price_history(game_id, is_pricing_error)");
      } catch (err: any) {
        console.warn('[Migration 024] idx_price_history_reliable notice:', err?.message);
      }

      // c. Legacy safety net: check if anomalies is still a TABLE
      try {
        const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='anomalies'").get();
        if (tableCheck) {
          db.exec(`
            INSERT OR IGNORE INTO pricing_errors (id, game_id, offer_id, error_type, confidence, reason, detected_at, is_dismissed)
            SELECT id, game_id, offer_id, COALESCE(anomaly_type,'PRICE_GLITCH'), COALESCE(score,0.0), COALESCE(reason,''), detected_at, COALESCE(is_dismissed,0)
            FROM anomalies;
          `);
          db.exec("DROP TABLE anomalies");
        }
      } catch (err: any) {
        console.warn('[Migration 024] legacy anomalies table safety net notice:', err?.message);
      }

      // d. CREATE VIEW IF NOT EXISTS anomalies
      try {
        db.exec(`
          CREATE VIEW IF NOT EXISTS anomalies AS 
          SELECT 
            id, 
            game_id, 
            offer_id, 
            error_type AS anomaly_type, 
            confidence AS score, 
            reason, 
            detected_at, 
            is_dismissed 
          FROM pricing_errors;
        `);
      } catch (err: any) {
        console.warn('[Migration 024] anomalies view create notice:', err?.message);
      }

      // e. Re-create the three INSTEAD OF triggers
      try {
        db.exec(`
          CREATE TRIGGER IF NOT EXISTS trg_delete_anomalies INSTEAD OF DELETE ON anomalies BEGIN
            DELETE FROM pricing_errors WHERE id = OLD.id;
          END;
        `);
      } catch (err: any) {
        console.warn('[Migration 024] trg_delete_anomalies notice:', err?.message);
      }

      try {
        db.exec(`
          CREATE TRIGGER IF NOT EXISTS trg_update_anomalies INSTEAD OF UPDATE ON anomalies BEGIN
            UPDATE pricing_errors 
            SET is_dismissed = NEW.is_dismissed,
                error_type = COALESCE(NEW.anomaly_type, error_type),
                confidence = COALESCE(NEW.score, confidence),
                reason = COALESCE(NEW.reason, reason),
                detected_at = COALESCE(NEW.detected_at, detected_at)
            WHERE id = OLD.id;
          END;
        `);
      } catch (err: any) {
        console.warn('[Migration 024] trg_update_anomalies notice:', err?.message);
      }

      try {
        db.exec(`
          CREATE TRIGGER IF NOT EXISTS trg_insert_anomalies INSTEAD OF INSERT ON anomalies BEGIN
            INSERT INTO pricing_errors (id, game_id, offer_id, error_type, confidence, reason, detected_at, is_dismissed)
            VALUES (NEW.id, NEW.game_id, NEW.offer_id, NEW.anomaly_type, NEW.score, NEW.reason, NEW.detected_at, NEW.is_dismissed);
          END;
        `);
      } catch (err: any) {
        console.warn('[Migration 024] trg_insert_anomalies notice:', err?.message);
      }

      // f. Ensure offers with active pricing errors have is_likely_pricing_error = 1
      try {
        db.exec(`
          UPDATE offers 
          SET is_likely_pricing_error = 1 
          WHERE id IN (SELECT offer_id FROM pricing_errors WHERE is_dismissed = 0);
        `);
      } catch (err: any) {
        console.warn('[Migration 024] offers is_likely_pricing_error sync notice:', err?.message);
      }
    }
  },
  {
    name: '025_add_games_is_delisted',
    up: (db) => {
      try {
        db.exec("ALTER TABLE games ADD COLUMN is_delisted INTEGER NOT NULL DEFAULT 0");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
    }
  },
  {
    name: '026_cleanup_false_sub_euro_glitches',
    up: (db) => {
      // 1. Dismiss false Sub-Euro pricing errors on offers >= €1.00
      try {
        db.exec(`
          UPDATE pricing_errors
          SET is_dismissed = 1
          WHERE is_dismissed = 0
            AND offer_id IN (
              SELECT id FROM offers WHERE price_eur >= 1.005
            )
            AND (reason LIKE '%Sub-Euro%' OR error_type = 'DECIMAL_SHIFT');
        `);
      } catch (err: any) {
        console.warn('[Migration 026] pricing_errors cleanup notice:', err?.message);
      }

      // 2. Clear is_likely_pricing_error flag on those unflagged offers
      try {
        db.exec(`
          UPDATE offers
          SET is_likely_pricing_error = 0
          WHERE is_likely_pricing_error = 1
            AND price_eur >= 1.005
            AND id NOT IN (SELECT offer_id FROM pricing_errors WHERE is_dismissed = 0);
        `);
      } catch (err: any) {
        console.warn('[Migration 026] offers unflag notice:', err?.message);
      }

      // 3. Recompute all best deals with newly unflagged offers
      try {
        const FRESHNESS_WINDOW_HOURS = 72;
        db.exec(`
          UPDATE offers SET is_best_deal = 0;
          WITH ranked AS (
            SELECT id, ROW_NUMBER() OVER (
              PARTITION BY game_id
              ORDER BY
                CASE
                  WHEN (julianday('now') - julianday(COALESCE(last_observed_at, fetched_at))) * 24 <= ${FRESHNESS_WINDOW_HOURS} THEN 0
                  ELSE 1
                END ASC,
                price_eur ASC,
                COALESCE(last_observed_at, fetched_at) DESC
            ) as rn
            FROM offers
            WHERE is_valid = 1 AND is_likely_pricing_error = 0
          )
          UPDATE offers SET is_best_deal = 1 WHERE id IN (SELECT id FROM ranked WHERE rn = 1);
        `);
      } catch (err: any) {
        console.warn('[Migration 026] recompute best deals notice:', err?.message);
      }
    }
  },
  {
    name: '027_add_family_sharing_exclusions',
    up: (db) => {
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS family_sharing_exclusions (
            steam_app_id INTEGER PRIMARY KEY,
            reason TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
          );
          CREATE INDEX IF NOT EXISTS idx_family_sharing_exclusions_app_id ON family_sharing_exclusions(steam_app_id);
        `);
      } catch (err: any) {
        console.warn('[Migration 027] Notice:', err?.message);
      }
    }
  },
  {
    name: '028_composite_indexes_and_fx_audit',
    up: (db) => {
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_wishlist_profile_active_priority ON wishlist_entries(profile_id, is_active, priority);");
      } catch (err: any) {
        console.warn('[Migration 028] Notice idx_wishlist_profile_active_priority:', err?.message);
      }

      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_offers_game_valid_error_price ON offers(game_id, is_valid, is_likely_pricing_error, price_eur);");
      } catch (err: any) {
        console.warn('[Migration 028] Notice idx_offers_game_valid_error_price:', err?.message);
      }

      try {
        db.exec("ALTER TABLE source_observations ADD COLUMN fx_rate REAL DEFAULT 1.0;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      try {
        db.exec("ALTER TABLE source_observations ADD COLUMN fx_rate_timestamp TEXT;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
    }
  },
  {
    name: '029_anomaly_feedback_loop',
    up: (db) => {
      try {
        db.exec("ALTER TABLE pricing_errors ADD COLUMN user_feedback TEXT DEFAULT NULL;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      try {
        db.exec("ALTER TABLE pricing_errors ADD COLUMN feedback_at TEXT DEFAULT NULL;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_pricing_errors_feedback ON pricing_errors(user_feedback);");
      } catch (err: any) {
        console.warn('[Migration 029] idx_pricing_errors_feedback notice:', err?.message);
      }
    }
  },
  {
    name: '030_purchases_and_savings_tracker',
    up: (db) => {
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS purchases (
            id TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
            game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
            offer_id TEXT REFERENCES offers(id) ON DELETE SET NULL,
            merchant_id TEXT REFERENCES merchants(id) ON DELETE SET NULL,
            price_eur REAL NOT NULL,
            msrp_eur REAL,
            typical_median_eur REAL,
            savings_vs_msrp_eur REAL,
            savings_vs_median_eur REAL,
            purchased_at TEXT NOT NULL,
            notes TEXT,
            created_at TEXT NOT NULL
          );
        `);
      } catch (err: any) {
        console.warn('[Migration 030] purchases table create notice:', err?.message);
      }

      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_profile_date ON purchases(profile_id, purchased_at DESC);");
      } catch (err: any) {
        console.warn('[Migration 030] idx_purchases_profile_date notice:', err?.message);
      }

      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_game ON purchases(game_id);");
      } catch (err: any) {
        console.warn('[Migration 030] idx_purchases_game notice:', err?.message);
      }
    }
  },
  {
    name: '031_perf_indexes_and_best_deal_optimization',
    up: (db) => {
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_sync_runs_started_at ON sync_runs(started_at DESC);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_sync_runs_started_at notice:', err?.message);
      }
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_pricing_errors_offer ON pricing_errors(offer_id, is_dismissed);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_pricing_errors_offer notice:', err?.message);
      }
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_pricing_errors_game_dismissed ON pricing_errors(game_id, is_dismissed);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_pricing_errors_game_dismissed notice:', err?.message);
      }
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_recorded_at ON price_history(recorded_at);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_price_history_recorded_at notice:', err?.message);
      }
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_price_history_game_merchant ON price_history(game_id, merchant_id, is_pricing_error, recorded_at DESC);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_price_history_game_merchant notice:', err?.message);
      }
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_offers_game_best_deal ON offers(game_id, is_best_deal);");
      } catch (err: any) {
        console.warn('[Migration 031] idx_offers_game_best_deal notice:', err?.message);
      }
    }
  },
  {
    name: '032_restore_uninvalidated_keyshop_offers',
    up: (db) => {
      // Find games where all AllKeyShop-exclusive offers were mistakenly wiped out to 0 valid
      // (e.g. from manual override calling invalidateStaleForGameSource with empty offer list)
      try {
        const games = db.prepare(`
          SELECT o.game_id
          FROM offers o
          JOIN source_observations so ON so.offer_id = o.id AND so.source_code = 'allkeyshop'
          WHERE NOT EXISTS (
            SELECT 1 FROM source_observations other_so 
            WHERE other_so.offer_id = o.id AND other_so.source_code != 'allkeyshop'
          )
          GROUP BY o.game_id
          HAVING COUNT(CASE WHEN o.is_valid = 1 THEN 1 END) = 0
             AND COUNT(CASE WHEN o.is_valid = 0 AND o.last_observed_at >= datetime('now', '-14 days') THEN 1 END) > 0
        `).all() as { game_id: string }[];

        if (games.length > 0) {
          const restoreStmt = db.prepare(`
            UPDATE offers
            SET is_valid = 1, updated_at = datetime('now')
            WHERE id IN (
              SELECT o.id
              FROM offers o
              JOIN source_observations so ON so.offer_id = o.id AND so.source_code = 'allkeyshop'
              WHERE o.game_id = ?
                AND o.is_valid = 0
                AND o.last_observed_at >= datetime('now', '-14 days')
                AND NOT EXISTS (
                  SELECT 1 FROM source_observations other_so 
                  WHERE other_so.offer_id = o.id AND other_so.source_code != 'allkeyshop'
                )
                AND NOT EXISTS (
                  SELECT 1 FROM offers newer_o
                  JOIN source_observations newer_so ON newer_so.offer_id = newer_o.id AND newer_so.source_code = 'allkeyshop'
                  WHERE newer_o.game_id = o.game_id
                    AND newer_o.merchant_id = o.merchant_id
                    AND newer_o.last_observed_at > o.last_observed_at
                )
            )
          `);

          const updateAksPriceStmt = db.prepare(`
            UPDATE games
            SET allkeyshop_last_price_eur = (
              SELECT MIN(price_eur) FROM offers
              WHERE game_id = ? AND is_valid = 1 AND price_eur > 0.05
              AND id IN (
                SELECT offer_id FROM source_observations WHERE source_code = 'allkeyshop'
              )
            )
            WHERE id = ? AND allkeyshop_last_price_eur IS NULL
          `);

          for (const { game_id } of games) {
            restoreStmt.run(game_id);
            updateAksPriceStmt.run(game_id, game_id);
          }

          // Recompute best deal assignment across affected games
          db.exec(`
            UPDATE offers SET is_best_deal = 0 WHERE is_best_deal = 1;
            WITH ranked AS (
              SELECT id, ROW_NUMBER() OVER (
                PARTITION BY game_id
                ORDER BY
                  CASE
                    WHEN (julianday('now') - julianday(COALESCE(last_observed_at, fetched_at))) * 24 <= 72 THEN 0
                    ELSE 1
                  END ASC,
                  price_eur ASC,
                  COALESCE(last_observed_at, fetched_at) DESC
              ) as rn
              FROM offers
              WHERE is_valid = 1 AND is_likely_pricing_error = 0
            )
            UPDATE offers SET is_best_deal = 1 WHERE id IN (SELECT id FROM ranked WHERE rn = 1);
          `);
        }
      } catch (err: any) {
        console.warn('[Migration 032] restore_uninvalidated_keyshop_offers notice:', err?.message);
      }
    }
  },
  {
    name: '033_add_offers_game_valid_anomaly_index',
    up: (db) => {
      try {
        db.exec("CREATE INDEX IF NOT EXISTS idx_offers_game_valid_anomaly ON offers(game_id, is_valid, is_likely_pricing_error)");
      } catch (err: any) {
        console.warn('[Migration 033] notice:', err?.message);
      }
    }
  },
  {
    name: '034_deactivate_allkeyshop',
    up: (db) => {
      try {
        db.exec(`
          UPDATE sources 
          SET is_enabled = 0, state = 'DISABLED', name = 'AllKeyShop (Deactivated)' 
          WHERE code = 'allkeyshop'
        `);
      } catch (err: any) {
        console.warn('[Migration 034] notice:', err?.message);
      }
    }
  },
  {
    name: '035_add_nexarda_and_superduperbundle_sources',
    up: (db) => {
      try {
        db.exec(`
          INSERT OR IGNORE INTO sources (id, code, name, is_enabled, priority, state, created_at, updated_at) VALUES
          ('src-nexarda', 'nexarda', 'NEXARDA', 1, 5, 'NORMAL', datetime('now'), datetime('now')),
          ('src-superduperbundle', 'superduperbundle', 'SuperDuperBundle', 1, 6, 'NORMAL', datetime('now'), datetime('now'));
        `);
      } catch (err: any) {
        console.warn('[Migration 035] sources notice:', err?.message);
      }
      try {
        db.exec("ALTER TABLE games ADD COLUMN nexarda_id INTEGER");
      } catch (err: any) {
        if (!err?.message?.includes('duplicate column')) {
          console.warn('[Migration 035] nexarda_id column notice:', err?.message);
        }
      }
    }
  }
,
  {
    name: '036_heal_zombie_pricing_error_events_and_reclassify_keyshops',
    up: (db) => {
      // 1. Reclassify keyshops mistakenly marked as official
      try {
        db.exec(`
          UPDATE merchants SET is_official = 0 WHERE lower(code) IN (
            'gameseal', 'hrk', 'hrkgame', 'loaded', 'electronicfirst', 'difmark', 'driffle',
            'k4g', 'kinguin', 'eneba', 'gamivo', 'g2a', 'instantgaming', 'gamerthor',
            'gamersoutlet', 'gamingdragons', 'igroshop', 'keydra', 'lootbar', 'mmoga',
            'premiumcdkeys', 'yuplay', 'zapagames', 'playerland', 'erysta', 'ggpick', 'gameboost'
          );
          UPDATE merchants SET is_official = 1 WHERE lower(code) IN (
            'gog', 'steam', 'epicgamestore', 'humblestore', 'fanatical', 'greenmangaming',
            'gamesplanet', 'gamesplanetde', 'gamesplanetfr', 'gamesplanetuk', 'gamesplanetus',
            'gamebillet', 'dlgamer', 'wingamestore', 'macgamestore', 'indiegala', 'indiegalastore',
            '2game', 'dreamgame', 'joybuggy', 'etailmarket', 'gamersgate', 'itch'
          );
        `);
      } catch (err: any) {
        console.warn('[Migration 036] merchant reclassification notice:', err?.message);
      }

      // 2. Heal offers where price_event is stuck as 'PRICING_ERROR' but offer is not an active pricing error
      try {
        const rows = db.prepare(`
          SELECT o.id, o.price_eur, o.original_price_eur, o.discount_percent,
                 g.base_price_eur, g.historical_low_eur, m.is_official,
                 (SELECT COUNT(DISTINCT source_code) FROM source_observations WHERE offer_id = o.id) as source_count
          FROM offers o
          JOIN games g ON o.game_id = g.id
          JOIN merchants m ON o.merchant_id = m.id
          WHERE o.price_event = 'PRICING_ERROR' AND (o.is_likely_pricing_error = 0 OR o.is_likely_pricing_error IS NULL)
        `).all() as any[];

        if (rows.length > 0) {
          const updateStmt = db.prepare(`UPDATE offers SET price_event = ? WHERE id = ?`);
          for (const r of rows) {
            const pEur = Number(r.price_eur);
            if (isNaN(pEur) || pEur <= 0) continue;
            const healedEvent = detectPriceEvent({
              currentPriceEur: pEur,
              originalPriceEur: r.original_price_eur ? Number(r.original_price_eur) : undefined,
              basePriceEur: r.base_price_eur ? Number(r.base_price_eur) : undefined,
              historicalLowEur: r.historical_low_eur ? Number(r.historical_low_eur) : undefined,
              isOfficialMerchant: Boolean(r.is_official),
              sourceAgreementCount: Number(r.source_count || 1)
            }, false);
            updateStmt.run(healedEvent, r.id);
          }
        }
      } catch (err: any) {
        console.warn('[Migration 036] price_event healing notice:', err?.message);
      }

      // 3. Recompute best deals
      try {
        db.exec(BEST_DEAL_RECOMPUTE_ALL_SQL);
      } catch (err: any) {
        console.warn('[Migration 036] best deal recompute notice:', err?.message);
      }
    }
  },
  {
    name: '037_add_official_store_historical_low',
    up: (db) => {
      try {
        db.exec("ALTER TABLE games ADD COLUMN official_historical_low_eur REAL;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
      try {
        db.exec("ALTER TABLE games ADD COLUMN official_historical_low_date TEXT;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
      try {
        db.exec("ALTER TABLE games ADD COLUMN official_historical_low_source TEXT;");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      try {
        db.exec(`
          UPDATE games SET
            official_historical_low_eur = (
              SELECT MIN(ph.price_eur)
              FROM price_history ph
              JOIN merchants m ON ph.merchant_id = m.id
              WHERE ph.game_id = games.id 
                AND m.is_official = 1 
                AND ph.is_pricing_error = 0 
                AND ph.price_eur > 0.05
            ),
            official_historical_low_date = (
              SELECT ph.recorded_at
              FROM price_history ph
              JOIN merchants m ON ph.merchant_id = m.id
              WHERE ph.game_id = games.id 
                AND m.is_official = 1 
                AND ph.is_pricing_error = 0 
                AND ph.price_eur > 0.05
              ORDER BY ph.price_eur ASC, ph.recorded_at ASC
              LIMIT 1
            ),
            official_historical_low_source = (
              SELECT m.name
              FROM price_history ph
              JOIN merchants m ON ph.merchant_id = m.id
              WHERE ph.game_id = games.id 
                AND m.is_official = 1 
                AND ph.is_pricing_error = 0 
                AND ph.price_eur > 0.05
              ORDER BY ph.price_eur ASC, ph.recorded_at ASC
              LIMIT 1
            )
          WHERE EXISTS (
            SELECT 1 FROM price_history ph
            JOIN merchants m ON ph.merchant_id = m.id
            WHERE ph.game_id = games.id AND m.is_official = 1 AND ph.is_pricing_error = 0 AND ph.price_eur > 0.05
          );
        `);
      } catch (err: any) {
        console.warn('[Migration 037] notice:', err?.message);
      }
    }
  },
  {
    name: '038_add_sale_cadence_and_subscriptions',
    up: (db) => {
      try { db.exec("ALTER TABLE games ADD COLUMN sale_cadence TEXT DEFAULT 'STANDARD_CADENCE';"); } catch (e) {}
      try { db.exec("ALTER TABLE games ADD COLUMN avg_days_between_sales INTEGER;"); } catch (e) {}
      try { db.exec("ALTER TABLE games ADD COLUMN days_since_last_sale INTEGER;"); } catch (e) {}
      try { db.exec("ALTER TABLE games ADD COLUMN subscription_services TEXT;"); } catch (e) {}

      // Backfill subscriptions
      try {
        const games = db.prepare("SELECT id, steam_app_id, title FROM games WHERE steam_app_id IS NOT NULL").all() as any[];
        const updateSubStmt = db.prepare("UPDATE games SET subscription_services = ? WHERE id = ?");
        for (const g of games) {
          const subs = getGameSubscriptions(g.steam_app_id, g.title);
          if (subs && subs.length > 0) {
            updateSubStmt.run(subs.join(','), g.id);
          }
        }
      } catch (err: any) {
        console.warn('[Migration 038] subscription backfill notice:', err?.message);
      }

      // Backfill sale cadence
      try {
        const games = db.prepare("SELECT id, base_price_eur, typical_sale_median_eur FROM games").all() as any[];
        const getHistoryStmt = db.prepare("SELECT price_eur, is_pricing_error, recorded_at FROM price_history WHERE game_id = ? ORDER BY recorded_at ASC");
        const updateCadenceStmt = db.prepare("UPDATE games SET sale_cadence = ?, avg_days_between_sales = ?, days_since_last_sale = ? WHERE id = ?");

        for (const g of games) {
          const rawHistory = getHistoryStmt.all(g.id) as any[];
          if (!rawHistory || rawHistory.length < 2) continue;

          const history = rawHistory.map(h => ({
            id: '',
            gameId: g.id,
            merchantId: '',
            merchantName: '',
            merchantCode: '',
            isOfficial: true,
            sourceCode: 'steam' as const,
            priceEur: Number(h.price_eur),
            discountPercent: 0,
            priceEvent: 'NONE' as const,
            isPricingError: Boolean(h.is_pricing_error),
            recordedAt: h.recorded_at
          }));

          const cycle = analyzeDiscountCycle(
            history, 
            g.base_price_eur ? Number(g.base_price_eur) : undefined,
            g.typical_sale_median_eur ? Number(g.typical_sale_median_eur) : undefined
          );

          let cadence = 'STANDARD_CADENCE';
          if (cycle.saleFrequencyCategory === 'Rare') cadence = 'RARE_SALE';
          else if (cycle.saleFrequencyCategory === 'Frequent') cadence = 'ROUTINE_SALE';

          updateCadenceStmt.run(cadence, cycle.avgDaysBetweenSales ?? null, cycle.daysSinceLastSale ?? null, g.id);
        }
      } catch (err: any) {
        console.warn('[Migration 038] cadence backfill notice:', err?.message);
      }
    }
  },
  {
    name: '039_merchant_platform_storefront_classification',
    up: (db) => {
      try {
        db.exec(`
          UPDATE merchants 
          SET is_official = 1 
          WHERE LOWER(code) IN ('blizzard', 'microsoftstore', 'ubisoftstore', 'battlenet', 'uplay', 'ubisoft')
             OR LOWER(name) LIKE '%blizzard%'
             OR LOWER(name) LIKE '%microsoft store%'
             OR LOWER(name) LIKE '%ubisoft%';
        `);
      } catch (err: any) {
        console.warn('[Migration 039] notice:', err?.message);
      }
    }
  },
  {
    name: '040_edition_aware_price_history_and_offers',
    up: (db) => {
      // 1. Add edition and confidence columns to price_history
      try {
        db.exec("ALTER TABLE price_history ADD COLUMN edition_key TEXT DEFAULT 'standard';");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
      try {
        db.exec("ALTER TABLE price_history ADD COLUMN edition_name TEXT DEFAULT 'Standard Edition';");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
      try {
        db.exec("ALTER TABLE price_history ADD COLUMN identity_confidence TEXT DEFAULT 'CONFIDENT';");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      // Create price_history indexes
      try {
        db.exec(`
          CREATE INDEX IF NOT EXISTS idx_price_history_edition_stream 
          ON price_history(game_id, merchant_id, source_code, edition_key, recorded_at);
          CREATE INDEX IF NOT EXISTS idx_price_history_confidence 
          ON price_history(identity_confidence);
        `);
      } catch (err: any) {
        console.warn('[Migration 040] price_history index notice:', err?.message);
      }

      // 2. Recreate offers table to include edition_key in UNIQUE constraint
      const tableInfo = db.prepare("PRAGMA table_info(offers)").all() as any[];
      const hasEditionKey = tableInfo.some(col => col.name === 'edition_key');

      if (!hasEditionKey) {
        db.exec(`
          CREATE TABLE offers_new (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
            merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
            product_type TEXT NOT NULL,
            region_type TEXT NOT NULL,
            region_code TEXT,
            region_confidence REAL NOT NULL DEFAULT 1.0,
            price_eur REAL NOT NULL,
            original_price_eur REAL,
            raw_price REAL,
            raw_currency TEXT DEFAULT 'EUR',
            raw_original_price REAL,
            discount_percent INTEGER NOT NULL DEFAULT 0,
            voucher_code TEXT,
            deal_url TEXT NOT NULL,
            is_best_deal INTEGER NOT NULL DEFAULT 0,
            is_valid INTEGER NOT NULL DEFAULT 1,
            price_event TEXT NOT NULL DEFAULT 'NONE',
            is_likely_pricing_error INTEGER NOT NULL DEFAULT 0,
            pricing_error_confidence REAL NOT NULL DEFAULT 0.0,
            pricing_error_type TEXT,
            pricing_error_reason TEXT,
            edition_key TEXT NOT NULL DEFAULT 'standard',
            edition_name TEXT DEFAULT 'Standard Edition',
            identity_confidence TEXT NOT NULL DEFAULT 'CONFIDENT',
            fetched_at TEXT NOT NULL,
            last_observed_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(game_id, merchant_id, product_type, region_type, edition_key)
          );

          INSERT INTO offers_new (
            id, game_id, merchant_id, product_type, region_type, region_code, region_confidence,
            price_eur, original_price_eur, raw_price, raw_currency, raw_original_price,
            discount_percent, voucher_code, deal_url, is_best_deal, is_valid, price_event,
            is_likely_pricing_error, pricing_error_confidence, pricing_error_type, pricing_error_reason,
            edition_key, edition_name, identity_confidence,
            fetched_at, last_observed_at, created_at, updated_at
          )
          SELECT
            id, game_id, merchant_id, product_type, region_type, region_code, region_confidence,
            price_eur, original_price_eur, raw_price, raw_currency, raw_original_price,
            discount_percent, voucher_code, deal_url, is_best_deal, is_valid, price_event,
            is_likely_pricing_error, pricing_error_confidence, pricing_error_type, pricing_error_reason,
            'standard' AS edition_key,
            'Standard Edition' AS edition_name,
            'CONFIDENT' AS identity_confidence,
            fetched_at, last_observed_at, created_at, updated_at
          FROM offers;

          DROP TABLE offers;
          ALTER TABLE offers_new RENAME TO offers;

          CREATE INDEX IF NOT EXISTS idx_offers_game_id ON offers(game_id);
          CREATE INDEX IF NOT EXISTS idx_offers_merchant_id ON offers(merchant_id);
          CREATE INDEX IF NOT EXISTS idx_offers_best_valid ON offers(game_id, is_valid, is_best_deal);
          CREATE INDEX IF NOT EXISTS idx_offers_game_valid_price ON offers(game_id, is_valid, price_eur);
          CREATE INDEX IF NOT EXISTS idx_offers_price_event ON offers(price_event);
          CREATE INDEX IF NOT EXISTS idx_offers_price ON offers(price_eur);
          CREATE INDEX IF NOT EXISTS idx_offers_game_best_deal ON offers(game_id, is_best_deal);
          CREATE INDEX IF NOT EXISTS idx_offers_pricing_error ON offers(is_likely_pricing_error);
          CREATE INDEX IF NOT EXISTS idx_offers_edition ON offers(game_id, edition_key);
        `);
      }
    }
  },
  {
    name: '041_activation_platform_identity',
    up: (db) => {
      // 1. Add activation_platform and region_type to price_history
      try {
        db.exec("ALTER TABLE price_history ADD COLUMN activation_platform TEXT DEFAULT 'unknown';");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }
      try {
        db.exec("ALTER TABLE price_history ADD COLUMN region_type TEXT NOT NULL DEFAULT 'unknown';");
      } catch (e: any) {
        if (!e.message?.includes('duplicate column')) throw e;
      }

      // 2. Rebuild offers table with semantic activation_platform and updated composite unique constraint
      const offersCols = db.prepare(`PRAGMA table_info(offers)`).all() as { name: string }[];
      const colNames = offersCols.map(c => c.name);

      if (!colNames.includes('activation_platform')) {
        db.exec(`
          CREATE TABLE IF NOT EXISTS offers_new (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
            merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
            product_type TEXT NOT NULL,
            region_type TEXT NOT NULL,
            region_code TEXT,
            region_confidence REAL NOT NULL DEFAULT 1.0,
            price_eur REAL NOT NULL,
            original_price_eur REAL,
            raw_price REAL,
            raw_currency TEXT DEFAULT 'EUR',
            raw_original_price REAL,
            discount_percent INTEGER NOT NULL DEFAULT 0,
            voucher_code TEXT,
            deal_url TEXT NOT NULL,
            is_best_deal INTEGER NOT NULL DEFAULT 0,
            is_valid INTEGER NOT NULL DEFAULT 1,
            price_event TEXT NOT NULL DEFAULT 'NONE',
            is_likely_pricing_error INTEGER NOT NULL DEFAULT 0,
            pricing_error_confidence REAL NOT NULL DEFAULT 0.0,
            pricing_error_type TEXT,
            pricing_error_reason TEXT,
            edition_key TEXT NOT NULL DEFAULT 'standard',
            edition_name TEXT DEFAULT 'Standard Edition',
            identity_confidence TEXT NOT NULL DEFAULT 'CONFIDENT',
            activation_platform TEXT NOT NULL DEFAULT 'steam',
            fetched_at TEXT NOT NULL,
            last_observed_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(game_id, merchant_id, product_type, region_type, edition_key, activation_platform)
          );

          INSERT INTO offers_new (
            id, game_id, merchant_id, product_type, region_type, region_code, region_confidence,
            price_eur, original_price_eur, raw_price, raw_currency, raw_original_price,
            discount_percent, voucher_code, deal_url, is_best_deal, is_valid, price_event,
            is_likely_pricing_error, pricing_error_confidence, pricing_error_type, pricing_error_reason,
            edition_key, edition_name, identity_confidence, activation_platform,
            fetched_at, last_observed_at, created_at, updated_at
          )
          SELECT
            o.id, o.game_id, o.merchant_id, o.product_type, o.region_type, o.region_code, o.region_confidence,
            o.price_eur, o.original_price_eur, o.raw_price, o.raw_currency, o.raw_original_price,
            o.discount_percent, o.voucher_code, o.deal_url, o.is_best_deal, o.is_valid, o.price_event,
            o.is_likely_pricing_error, o.pricing_error_confidence, o.pricing_error_type, o.pricing_error_reason,
            o.edition_key, o.edition_name, o.identity_confidence,
            CASE
              WHEN m.code = 'steam' OR m.name = 'Steam Store' THEN 'steam'
              WHEN m.code = 'gog' OR m.name = 'GOG' THEN 'gog'
              WHEN m.code = 'epicgamestore' OR m.name = 'Epic Game Store' THEN 'epic'
              WHEN m.code = 'microsoftstore' OR m.name = 'Microsoft Store' THEN 'microsoft'
              WHEN m.code = 'ubisoftstore' OR m.name = 'Ubisoft Store' THEN 'ubisoft'
              WHEN m.code = 'eastore' OR m.name = 'EA Store' OR m.name = 'Origin' THEN 'ea'
              WHEN m.code = 'blizzard' OR m.name = 'Blizzard' THEN 'battlenet'
              WHEN m.code IN ('itch', 'zoomplatform') THEN 'drm_free'
              WHEN o.product_type IN ('STEAM_KEY', 'STEAM_GIFT') THEN 'steam'
              ELSE 'unknown'
            END AS activation_platform,
            o.fetched_at, o.last_observed_at, o.created_at, o.updated_at
          FROM offers o
          JOIN merchants m ON o.merchant_id = m.id;

          DROP TABLE offers;
          ALTER TABLE offers_new RENAME TO offers;

          CREATE INDEX IF NOT EXISTS idx_offers_game_id ON offers(game_id);
          CREATE INDEX IF NOT EXISTS idx_offers_merchant_id ON offers(merchant_id);
          CREATE INDEX IF NOT EXISTS idx_offers_best_valid ON offers(game_id, is_valid, is_best_deal);
          CREATE INDEX IF NOT EXISTS idx_offers_game_valid_price ON offers(game_id, is_valid, price_eur);
          CREATE INDEX IF NOT EXISTS idx_offers_price_event ON offers(price_event);
          CREATE INDEX IF NOT EXISTS idx_offers_price ON offers(price_eur);
          CREATE INDEX IF NOT EXISTS idx_offers_game_best_deal ON offers(game_id, is_best_deal);
          CREATE INDEX IF NOT EXISTS idx_offers_pricing_error ON offers(is_likely_pricing_error);
          CREATE INDEX IF NOT EXISTS idx_offers_edition ON offers(game_id, edition_key);
          CREATE INDEX IF NOT EXISTS idx_offers_platform ON offers(game_id, activation_platform);
        `);
      }

      // 3. Backfill price_history activation_platform with exact store semantics
      db.exec(`
        UPDATE price_history SET activation_platform = (
          SELECT CASE
            WHEN m.code = 'steam' OR m.name = 'Steam Store' THEN 'steam'
            WHEN m.code = 'gog' OR m.name = 'GOG' THEN 'gog'
            WHEN m.code = 'epicgamestore' OR m.name = 'Epic Game Store' THEN 'epic'
            WHEN m.code = 'microsoftstore' OR m.name = 'Microsoft Store' THEN 'microsoft'
            WHEN m.code = 'ubisoftstore' OR m.name = 'Ubisoft Store' THEN 'ubisoft'
            WHEN m.code = 'eastore' OR m.name = 'EA Store' OR m.name = 'Origin' THEN 'ea'
            WHEN m.code = 'blizzard' OR m.name = 'Blizzard' THEN 'battlenet'
            WHEN m.code IN ('itch', 'zoomplatform') THEN 'drm_free'
            WHEN price_history.source_code = 'steam' THEN 'steam'
            WHEN price_history.source_code = 'ggdeals' THEN 'steam'
            WHEN EXISTS (
              SELECT 1 FROM offers o 
              WHERE o.game_id = price_history.game_id 
                AND o.merchant_id = price_history.merchant_id 
                AND o.activation_platform = 'steam'
            ) THEN 'steam'
            ELSE 'unknown'
          END
          FROM merchants m
          WHERE m.id = price_history.merchant_id
        );

        -- 4. Backfill price_history region_type:
        -- Single-region pairs get their verified region from offers.
        -- Multi-region pairs and un-offered history remain 'unknown' for strict stream isolation.
        UPDATE price_history SET region_type = COALESCE(
          (
            SELECT MAX(o.region_type)
            FROM offers o
            WHERE o.game_id = price_history.game_id 
              AND o.merchant_id = price_history.merchant_id
            GROUP BY o.game_id, o.merchant_id
            HAVING COUNT(DISTINCT o.region_type) = 1
          ),
          'unknown'
        );

        CREATE INDEX IF NOT EXISTS idx_price_history_stream 
        ON price_history(game_id, merchant_id, source_code, edition_key, activation_platform, region_type, recorded_at);
      `);
    }
  },
  {
    name: '042_game_source_overrides',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_source_overrides (
          game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
          source_code TEXT NOT NULL,
          external_id TEXT,
          is_disabled INTEGER NOT NULL DEFAULT 0,
          note TEXT,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (game_id, source_code)
        );
      `);
    }
  }
];

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare(`SELECT name FROM schema_migrations`).all() as { name: string }[];
  const appliedSet = new Set(appliedRows.map(r => r.name));

  const insertStmt = db.prepare(`INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)`);

  // Temporarily disable foreign keys during migrations to allow table schema restructuring
  db.pragma('foreign_keys = OFF');
  try {
    for (const migration of MIGRATIONS) {
      if (appliedSet.has(migration.name)) continue;

      const tx = db.transaction(() => {
        migration.up(db);
        insertStmt.run(migration.name, new Date().toISOString());
      });

      try {
        tx();
      } catch (err: any) {
        console.error(`[Database Migration Error] Failed to execute migration "${migration.name}":`, err.message);
        throw err;
      }
    }
  } finally {
    db.pragma('foreign_keys = ON');
  }
}
