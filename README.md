# ⚡ Pricetool — Steam Wishlist Price Aggregator & Intelligence Engine

> **Personal self-hosted, cache-first game deal tracker and price intelligence engine designed to track 2,000+ Steam Wishlist games reliably without aggressive scraping or IP bans.**

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/license/mit)
[![Version](https://img.shields.io/badge/Version-2.12.0-blue.svg)](./package.json)
[![Tests](https://img.shields.io/badge/Tests-Vitest%20suite-emerald.svg)](./tests)
[![Platform](https://img.shields.io/badge/Platform-Linux%20x86--64-slate.svg)]()

---

## 🌟 What is Pricetool?

Pricetool is a high-performance, single-container self-hosted web application that monitors game deals across multiple official digital storefronts and marketplace keyshops using your **Steam Wishlist** as its primary input.

It solves the challenge of monitoring large wishlists (2,000+ games) with a **respectfully paced multi-source adapter architecture**, automatic canonical offer deduplication, historical low auto-reconciliation, an advanced **Pricing Error Engine with Self-Healing**, an explainable mathematical **Deal Score v2.4 (0–100)**, an interactive **Hybrid Split-View / Slide-in Details Panel** built with a **Linear/Raycast dark design system**, and a **Price Intelligence Advisor (BUY / FAIR / WAIT)** with interactive SVG timeline charts.

---

## 🚀 Key Features

### 1. Multi-Source Aggregation & Respectful Pacing
* **Steam Wishlist Ingestion**: Fast paginated batch import using Steam64 ID or Custom Profile URL (Pacing: 2000ms delay, 250ms jitter).
* **IsThereAnyDeal (ITAD v2/v3)**: Primary batch aggregator covering 40+ official stores (Steam, Humble, Fanatical, GOG, GMG, Gamesplanet, WinGameStore, etc.) with verified historical records (Pacing: 1000ms delay, 200ms jitter, chunk-isolated error resilience).
* **CheapShark True Multi-AppID Batching**: Public batch API covering 25+ official retailers (Steam, Green Man Gaming, Fanatical, GOG, Epic Games, GameBillet, etc.) without requiring an API key. Bundles **25 Steam App IDs per comma-separated request** (`/api/1.0/deals?steamAppID=id1,id2,...&pageSize=60`), handles pagination up to 3 pages, enriches Metacritic scores and review links, shares cooldown via circuit breaker on 429 inline backoff, caps Cloudflare `Retry-After` at 300s, and supports configurable `USER_AGENT` (Pacing: 1500ms delay, 250ms jitter).
* **GG.deals**: Direct official retail and marketplace cross-verification with intra-source family conflict detection (`SOURCE_FAMILY_CONFLICT`, $\ge 2.0\times$) and `OVER_MSRP` detection (Pacing: 1500ms delay, 300ms jitter).
* **NEXARDA™ API v3**: Multi-retailer price aggregator adapter covering 20+ verified official and marketplace stores (CDKeys, Instant Gaming, Eneba, Kinguin, Gamivo, Steam, Green Man Gaming, Fanatical, etc.) via public REST API (`/api/v3/find` and `/api/v3/search`) with automatic voucher code extraction, currency normalization, polite pacing (`NEXARDA_DELAY_MS=500`), strict Retry-After compliance honoring 300s, 600s, and 1200s+ rate limit cooldowns, and automatic 404 missing-game invalidation to avoid repeat query spam.
* **SuperDuperBundle API v1**: High-speed secondary aggregator querying `/api/v1/lookup` in 50-game batches with direct Steam App ID resolution, store mapping, voucher codes, circuit breaker protection, and batch resilience (`SUPERDUPERBUNDLE_DELAY_MS=1000`, `SUPERDUPERBUNDLE_API_KEY`).
* **AllKeyShop (Retired from Main / Preserved in Backup Branch)**: The unofficial AllKeyShop scraper and solver requirement were retired from the main build in v2.10.1 in favor of high-performance native APIs (NEXARDA and SuperDuperBundle). The full scraper, FlareSolverr integration, and catalog indexing implementation are preserved in branch `backup/allkeyshop-full-scraper`.
* **Canonical Deduplication**: Multiple adapters observing the same store (e.g. Fanatical reported by both ITAD and CheapShark) collapse into a single canonical offer backed by multi-source observations (`source_observations`).
* **Dynamic Currency Handling**: Preserves raw source currencies (`USD`, `GBP`, `HUF`, `EUR`) alongside normalized EUR prices using daily ECB exchange rates.
* **Epoch-Aware Rate Limit Parsing**: Handles delta seconds, HTTP-dates, and Unix epoch timestamps (from Cloudflare `X-RateLimit-Reset` and `ratelimit-reset` headers).

### 2. Pricing Error Engine & Self-Healing
* **Dedicated Data Safety Architecture**: Isolates suspected pricing errors from best-deal selection and Deal Score calculation into a dedicated `pricing_errors` system with full dismissal lifecycle.
* **Multi-Signal Error Classification**: Automatic categorization for `DECIMAL_SHIFT` (sub-euro glitches $\le 1.005\text{ €}$ on premium titles, missing digit shifts $\sim 1/10$ or $\sim 1/100$ on MSRP $\ge 30\text{ €}$, extreme drops $\le 3\%$ on MSRP $\ge 15\text{ €}$), `SOURCE_FAMILY_CONFLICT` (intra-family split $\ge 2.0\times$ between official and keyshops), `MARKET_OUTLIER`, `BELOW_ATL_IMPLAUSIBLE`, `OWN_HISTORY_BREAK`, `FRESH_RELEASE_DROP`, `EDITION_INVERSION`, and `FAKE_DISCOUNT`.
* **Independent Merchant Corroboration**: When $\ge 2$ independent fresh peer prices match within $\pm 40\%$, pricing error flags are safely overridden (`SUB_EURO_PREMIUM_GLITCH_CORROBORATED`), eliminating false alarms on genuine publisher flash sales.
* **Automated Self-Healing**: Database startup sweeps and post-sync hooks automatically dismiss pricing errors when prices increase, when offers are unflagged, or when cheaper valid offers exist.
* **Point-in-Time Database Snapshots**: 1-click manual database backup ("Backup DB") right inside the Data Safety review tab, performing zero-downtime snapshots via `better-sqlite3` backup API with `PRAGMA quick_check`.
* **Discord Glitch Hunter**: Real-time push alerts to Discord webhooks with crimson red embeds linking directly to the flagged offer and reporting error confidence.

### 3. Computed Deal Score v2.4 (0–100)
* **4-Pillar Transparent Mathematical Scoring**:
  * **$S_{\text{atl}}$ (Proximity to All-Time Low, 0–40 pts)**: Matches confirmed ATL awards 36 points base. Undercutting confirmed ATL awards up to +4 points bonus (maxing at 20% undercut). Unconfirmed or single-source ATL is penalized by 50%.
  * **$S_{\text{disc}}$ (Discount Depth, 0–30 pts)**: Calibrated against the own-type historical sale median rather than raw MSRP, preventing deep but standard discounts from artificially inflating scores.
  * **$S_{\text{hist}}$ (Historical Sale Distribution, 0–20 pts)**: Evaluates price position against the typical sale median.
  * **$S_{\text{mkt}}$ (Cross-Market Position, 0–10 pts)**: Evaluates competitiveness among all fresh peer offers.
* **Safety Caps & Reservations**:
  * **Provisional Cap**: Capped at 40 (no history), 65 (some history), or 80/85 (deep discount $\ge 60\%$) when $<5$ samples are recorded.
  * **Stale History Cap**: Capped at 60 when observations are $>90$ days old.
  * **Score 100 Reservation**: Capped at 99 unless the price beats the confirmed ATL by $\ge 5\%$.
* **Best Deals Dashboard**: Top deals carousel ranked by Shopping / Opportunity Score with aligned tier badges (`Exceptional` $\ge 80$, `Great` $\ge 70$, `Good` $\ge 60$, `Fair` $\ge 40$, `Weak` $< 40$).
* **Wishlist Statistics**: Live overview of total games, active discounts, confirmed all-time lows, active pricing errors, and average savings.
* **Smart Filter Bar & Quick Filters**: Multi-buyer filters including Metacritic Score slider, Steam User Review sentiment threshold (70%+, 80%+, 90%+), Below Typical Sale (IQR median discount), Buy Recommendation (`BUY`/`STRONG BUY`), Target Reached, Major Deals, Confirmed ATL, Trusted Stores Only, Active Anomalies, Maximum Price, and Family Shared exclusions.

### 4. Best Deal Selection, Dual ATLs & Fresh Drops Intelligence
* **Canonical Freshness Hierarchy & Official Tie-Breaker**: Best deal selection strictly prioritizes:
  $$\text{Fresh Safe Offers } (\le 72\text{h}) > \text{Stale Safe Offers} > \text{Glitched Offers (Excluded)}$$
  When an authorized official storefront (Steam, Humble, GOG, Fanatical, etc.) and a keyshop offer the exact same lowest price, the official store is preferentially crowned as the winning Best Deal (`m.is_official DESC`).
* **Dual All-Time Lows (Official Store ATL vs All-Store ATL)**: Tracks both `official_historical_low_eur` (publisher-authorized storefront low) and `historical_low_eur` (overall market low), enabling users to see record prices for both store types at a glance (`🛡️ Official Low`).
* **Instant ATL Auto-Reconciliation**: Whenever a safe valid offer undercuts the recorded historical low, the system automatically updates the game's historical low price, date, and source without manual intervention.
* **Fresh Drops Timeframe (1–7 Days) & Noise Filtering**: Instant visual radar for games that dropped in price recently (`⚡ Dropped 4h ago`). Implements smart micro-drop suppression: fluctuations $\le 1\%$ or $\le 0.02\text{ €}$ (e.g. €0.01 FX drift) are filtered out, ensuring alerts only trigger on genuine, meaningful price cuts below previous valid observations. Offers merely sitting near ATL without an active drop are strictly distinguished from true fresh sale events.
* **Sale Cadence & Rarity Intelligence**: Identifies annual promotion cadences to tag rare buying opportunities (`🔥 RARE SALE` for games discounted $\le 2\times/\text{year}$) versus standard predictable discount routines (`ROUTINE_SALE`).
* **Subscription Radar (Game Pass & EA Play)**: Live catalog tagging indicating when a wishlist game is currently playable at no additional cost on PC Game Pass (`🎮 Game Pass`) or EA Play (`⚡ EA Play`).

### 5. Price Intelligence & Decision Advisor
* **BUY / FAIR / WAIT Advice**: Deterministic recommendation engine explaining *why* a deal is worth buying now (`INSTANT_BUY`, `GREAT_DEAL`, `FAIR_DEAL`, `WAIT`, `OVERPRICED`).
* **Market Depth & Liquidity Warning**: Warns when liquidity is thin ($\le 9$ merchants) and current price exceeds the game's own historical sale median.
* **Rolling Period Lows**: Tracks 7-day, 30-day, 90-day, 1-year, and confirmed All-Time Low (ATL) from trusted offers. If history is incomplete, fields are explicitly reported as `null` without fabricating synthetic assumptions.
* **Typical Sale Price**: Statistical IQR (Tukey's Fences) outlier filtering computes the true historical median, $Q1$, and $Q3$ sale prices without distortion from glitches.
* **Price Volatility (CV)**: Calculates coefficient of variation on observed calendar days to classify pricing as `Stable`, `Moderate`, or `Volatile`.
* **Sale Drop Frequency**: Evaluates annual discount rhythm (`Frequent`, `Regular`, `Rare`).
* **Interactive SVG Price Chart**: Stepped price movement timeline with Steam MSRP baseline, ATL dashed line, Typical Sale band, and hover tooltips.

### 6. Linear / Raycast Dark UI & Hybrid Split-View Panel
* **Linear / Raycast Dark Aesthetic**: Clean developer-grade dark visual language with JetBrains Mono typography for pricing, discounts, and DealScores, crisp 1px borders, subtle glass/blur surfaces, and high-contrast semantic badges.
* **Hybrid Split-View / Slide-in Flyout Panel**: Clicking any game row slides out an ergonomic detailed intelligence panel from the right while keeping the main wishlist visible and keyboard-navigable (`j`/`k`/`↑`/`↓`/`Enter`/`Esc`). Falls back to a touch-optimized bottom sheet on mobile screens (<768px).
* **Inline Target Price Alerting**: Configure personal target price alerts directly inside the game slide-in panel with automatic trigger evaluation and visual indicators.
* **Source Adapters Diagnostics & Self-Healing**:
  * Real-time monitoring of all source queues, token-buckets, and circuit breakers.
  * **Automatic Note Dismissal**: Error notes disappear automatically once the next request succeeds or the circuit returns to `NORMAL`.
  * **Interactive Reset / Unpause**: 1-click button to reset degraded or paused circuit breakers and re-enable sources immediately.
* **Dedicated Free-to-Play Section**: Free games (`is_free = 1`) are separated into their own navigation tab with direct Steam launcher (`steam://run/<id>`) and store links, keeping the paid deal catalog clean.
* **Steam Family Sharing Exclusions & Auto-Detection**:
  * Automatically detects games owned by family accounts that are excluded by Steam from Family Sharing (e.g. EA App, Ubisoft Connect, Rockstar Games Launcher, lack of Storefront Category 62).
  * 1-click demark and restore in Game Details panel; 1-click batch auto-detection in Profiles modal.
  * Demarked titles are safely excluded from `hideFamilyShared` filtering and highlighted cleanly.
* **2 Ergonomic, High-Productivity View Modes**:
  * 📄 **Compact List View**: Streamlined horizontal row layout with cover thumbnail, full title, prices, store badge, deal score, and family status. Perfect for high-density scanning of 2,000+ games.
  * 🔲 **Grid View**: Visual card layout with cover artwork, discount percentage badge, Deal Score tier badge, and direct store jump buttons.
* **Full Keyboard Accessibility & Global Cheat Sheet Modal**: Instant view switching, list navigation (`j`/`k`, `/`, `Esc`), tab switching (`1`–`5`), sync dialog (`r`), and dedicated keyboard shortcuts cheat sheet modal triggered via `?` or the navbar help button.
* **Voucher Promo Code Badges & Market Depth Indicators**: Direct display of active winning voucher codes (`🎟️ CODE`) and merchant offer count depth (`(+N offers)`) on both Grid Game Cards and Compact List Rows.
* **Live Upstream Source Health Indicator**: Real-time status dot in the navigation bar showing green when all upstream sources are healthy and amber when any adapter enters backoff or cooldown.
* **High-Capacity Pagination**: Adjustable page limits (24, 50, 100, 200 items per page) and persistent user view preferences via `localStorage`.

### 7. Anti-Rate-Limit v1 REST API & Batch Pricing
* **`POST /api/v1/offers/batch`**: Bulk query resolving best prices, Deal Scores, and stores for up to 250 Steam games in a single request.
* **`POST /api/v1/games/resolve`**: Bulk Steam AppID and title matching against SQLite database.
* **`GET /api/family-sharing/exclusions` & `POST /api/family-sharing/auto-detect`**: Programmatic family sharing restriction management.
* **`POST /api/sources/:code/reset`**: Programmatic reset of source adapter circuit breakers and consecutive failure counters.
* **ETag & IETF Rate Limit Headers**: RFC-compliant caching (`304 Not Modified`) and standard `X-RateLimit-*` headers.
* **CSV Export (`GET /api/export/offers.csv`)**: 14-column spreadsheet export of all active offers and error evaluations.
* **Centralized Secret Sanitization**: System-wide protection via `sanitizeSecrets` redacting API keys, tokens, Discord webhooks, and sensitive parameters across all server logs, errors, and JSON telemetry.
* **Historical Repair Tooling**: Dedicated maintenance script (`scripts/repair-historical-price-events.cjs`) providing dry-run evaluation, transactional application, and safe non-destructive rollback for price event classifications.

---

## ⚡ Quick Start (Docker Compose)

### 1. Configure Environment
```bash
cp .env.example .env
```

Edit `.env` (optional API keys enhance coverage):
```env
PORT=3000
DATA_DIR=/data
CACHE_TTL_HOURS=6
STEAM_DELAY_MS=2000
ITAD_DELAY_MS=1000
CHEAPSHARK_DELAY_MS=1500
GGDEALS_DELAY_MS=1500
NEXARDA_DELAY_MS=500
SUPERDUPERBUNDLE_DELAY_MS=1000
SUPERDUPERBUNDLE_API_KEY=        # Optional: Free key from https://superduperbundle.com/tools/api/#keys (2,500 games/10min)
ITAD_API_KEY=                    # Optional: Free key from https://isthereanydeal.com/dev/app/
GGDEALS_API_KEY=                 # Optional: Free key from https://gg.deals/api/
```

### 2. Run Container
```bash
docker compose up -d
```

Open **`http://localhost:3000`** in your browser!

---

## 🛠️ Local Development

### Prerequisites
* Node.js 22 LTS or later
* npm 10+

### Setup & Commands
```bash
# 1. Install dependencies
npm install

# 2. Run Fastify backend and React 19 frontend concurrently with hot-reload
npm run dev

# 3. Run the automated test suite
npm test

# 4. Run TypeScript typecheck
npm run typecheck

# 5. Build production bundle (Vite SPA + TypeScript Server)
npm run build

# 6. Start production server locally
npm start
```

---

## 💾 Data Persistence & Architecture

All persistent runtime data is stored in the `/data` directory:
* `/data/pricetool.db` — SQLite database running in WAL (Write-Ahead Logging) mode with cached prepared statements.
* `/data/pricetool.db-wal` & `/data/pricetool.db-shm` — Write-ahead buffers for non-blocking concurrent reads.
* `/data/backups/` — Rolling 7-day automated zero-downtime snapshots verified with `PRAGMA quick_check`.

In Docker, `./data` on the host is mapped to `/data` in the container. Upgrades and container rebuilds **never** destroy your wishlist, observations, or price history.

### 🌐 Fonts & External Assets
The web interface loads typography (Inter and JetBrains Mono) from Google Fonts CDN (`src/client/index.html`). In offline or air-gapped deployments, standard system fonts (`sans-serif` and `monospace`) are used automatically as fallbacks.

---

## ⚠️ Steam Privacy Requirement

To import your wishlist, your **Steam Profile** and **Game Details** privacy settings must be set to **Public** in Steam Community (`Profile -> Edit Profile -> Privacy Settings -> My profile: Public, Game details: Public`).

Pricetool does not require, store, or automate Steam account credentials, session cookies, or private tokens.

---

## 📚 Documentation

Comprehensive architectural, operational, and user documentation is maintained in [`docs/`](./docs/):
* [`docs/README.md`](./docs/README.md) — Master documentation hub and sitemap.
* [`docs/architecture.md`](./docs/architecture.md) — Master technical specification, engines, and architecture (v2.12.0).
* [`docs/project-logs.md`](./docs/project-logs.md) — Release history, migrations 001–041, ADR-001–013, and incident post-mortems.
* [`docs/ideas-and-roadmap.md`](./docs/ideas-and-roadmap.md) — Comprehensive innovation backlog (ML forecasting, budget cart optimizer, bundles).
* [`docs/data-model.md`](./docs/data-model.md) — Database schema (all 16 tables, migrations 001–041), entity relations, and index designs.
* [`docs/backup-restore.md`](./docs/backup-restore.md) — Online zero-downtime backup, integrity verification, retention rotation, disaster recovery, and historical repair tooling.
* [`docs/sources.md`](./docs/sources.md) — Detailed adapter profiles, batching mechanisms, and rate limits.
* [`docs/api-data-matrix.md`](./docs/api-data-matrix.md) — Exhaustive matrix of data fields, API filters, query parameters, and endpoints for all sources.
* [`docs/sync.md`](./docs/sync.md) — Queue orchestration, circuit breakers, ATL quarantine, and pricing error detection.
* [`docs/user-guide.md`](./docs/user-guide.md) — Deal Score mathematics, purchase journal, multi-currency, and view modes.
* [`docs/development.md`](./docs/development.md) — Environment variables, local setup, testing, and Docker CI/CD.
* [`CONTRIBUTING.md`](./CONTRIBUTING.md) — Developer setup, coding standards, and pull request workflow.
* [`SECURITY.md`](./SECURITY.md) — Vulnerability reporting policy and security disclosures.
* [`CHANGELOG.md`](./CHANGELOG.md) — Complete release history and changes.
