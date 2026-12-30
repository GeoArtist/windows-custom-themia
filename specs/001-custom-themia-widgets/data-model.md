# Data Model: Custom Themia

## Core Configuration Hierarchy (`AppConfig` v5)

Persisted as pretty-printed JSON at `%APPDATA%\custom-themia\config.json` and mirrored identically between Rust (`src-tauri/src/config.rs`, `#[serde(rename_all = "camelCase")]`) and TypeScript (`src/types/config.ts`).

### 1. `AppConfig`
- `version: u32` — Current schema version `5` (automatic migrations from `< 4` and `< 5` in `config::migrate_config`).
- `general: GeneralConfig` — `language`, `autostart`, `defaultViewId`, `pinMode` (`"desktop" | "normal" | "always-on-top"`), `editMode`, `widgetsVisible`, `reduceEffects`.
- `style: StyleConfig` — Dark preset ID (`"terminal" | "default" | "midnight" | "glass" | "amber" | "custom"`), `accentColor`, `uiScale`, `fontFamily`, `fontSizePercent`, `cardBgColor`, `cardBgOpacity`, `headerBgColor`, `headerBgOpacity`, `headerTextColor`, `borderStyle`, `borderWidth`, `borderColor`, `borderOpacity`, `borderRadius`, `widgetGap`, `positiveColor`, `negativeColor`, `textColor`, `mutedTextColor`, optional `customSnapshot: StyleSnapshot`.
- `displays: Record<string, DisplayConfig>` — Keyed by stable monitor ID derived from its hardware path (`"display-<model>_<instance>"`; former index keys `"monitor-N"` are moved automatically at startup): `enabled`, `viewId`, `widgetScale` (`50–200`), `showViewBar`, `viewBarPosition`, `viewBarSize` (`"M" | "L" | "XL"`), `viewBarShowLabels`.
- `views: ViewConfig[]` — Named workspaces (`id`, `name`, `icon`, `groups: GroupConfig[]`, `standaloneWidgets: StandaloneWidget[]`).

### 2. `GroupConfig` & `StandaloneWidget`
- `GroupConfig`: `id`, `title`, `icon`, `headerPosition` (`"top" | "bottom" | "hidden"`), `transparentBg`, `borderMode`, `fillMode`, `collapsed`, `x`, `y`, `width` (default `736` for 2 cols / `368` for 1 col), `height?: number` (optional explicit height), `columns`, `widgets: WidgetConfig[]`.
- `StandaloneWidget`: `x`, `y`, `width` (default `360`), `height?: number` (default rendered `210`), `widget: WidgetConfig`.

### 3. `WidgetConfig`
- Common fields: `id`, `kind` (`"clock" | "weather" | "market"`), `name`, `colSpan`, optional independent `width` (`160–1400`, default `360`), optional independent `height` (`100–1200`, default `210`), `styleOverride: WidgetStyleOverride`.
- Variant payloads:
  - `clock?: ClockSettings` — `showSeconds`, `use24h`, `showDate`, `dateLocale`, `timezone`, `headerTitle`.
  - `weather?: WeatherSettings` — `cityName`, `regionLabel`, `latitude`, `longitude`, `unit` (`"C" | "F"`), `windUnit` (`"kmh" | "mph" | "ms"`), `refreshSeconds`, `showDetails`, `headerTitle`.
  - `market?: MarketSettings` — `symbol`, `displayTitle`, `assetType` (`"stock" | "crypto" | "forex" | "metal"`), `provider` (`"auto" | "yahoo" | "coingecko" | "binance"`), `coingeckoId?`, `currencyLabel`, `range` (`"1d" | "5d" | "1mo" | "3mo"`), `decimals`, `refreshSeconds`, `showChart`, `showMarketStatus`.

## Runtime State & Transitions

- **Edit Session Snapshot**: Entering `editMode: false -> true` captures `AppState.edit_snapshot = Some(prev_config)`. Calling `revert_edit_session` restores that exact snapshot with `editMode = false` and resyncs windows.
- **Window Topology Signature**: `window_topology_signature(&AppConfig)` hashes only window-structural attributes (`pin_mode`, `edit_mode`, `widgets_visible`, per-display visibility/view/viewbar, group & standalone IDs). Style-only edits keep the signature unchanged and broadcast `"config-updated"` with zero Win32 window churn.
- **Schema Migrations (`config::migrate_config`)**:
  - `< 4`: Upgrades legacy `group-stocks` placeholder to the 6 full-sized stock cards (`NVDA`, `ANT`, `INTC`, `AMD`, `TSLA`, `SPCX`).
  - `< 5`: Upgrades default 2-col groups (`660–700 -> 736 px`), nudges default `group-stocks` X (`736 -> 792 px`), upgrades default 1-col groups (`330–350 -> 368 px`), and upgrades default standalone widgets (`330–340 -> 360 px`) for uniform `360 × 210 px` cards.
