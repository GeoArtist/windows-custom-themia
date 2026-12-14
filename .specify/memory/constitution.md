# Custom Themia — Windows Desktop Widget Dashboard Constitution

## Core Principles

### I. Native Windows Desktop-Layer Integration (NON-NEGOTIABLE)
All desktop widget windows (`grp__*`, `wdg__*`, `vbar__*`) MUST render as frameless, transparent, taskbar-hidden (`WS_EX_TOOLWINDOW`) native Tauri v2 / WebView2 windows anchored cleanly to the Windows desktop layer (`HWND_BOTTOM` via `WM_WINDOWPOSCHANGING` subclassing, safely cleaned up on `WM_NCDESTROY`) without attaching cross-process input queues to `explorer.exe`. Cold startup MUST launch minimized to the System Tray (desktop widgets visible, Settings closed unless `--open-settings`/`--settings` is passed). A single-instance Windows Mutex (`Local\CustomThemiaSingleInstanceMutex`) paired with a named activation event (`Local\CustomThemiaOpenSettingsEvent`) and `AllowSetForegroundWindow` MUST prevent duplicate instances while ensuring any subsequent launch from an `.exe`, shortcut, or icon (unless invoked with `--autostart`) opens, restores, and focuses the Settings window. Windows autostart (`HKCU\...\Run`) MUST write `"<exe>" --autostart` and respect/clear `StartupApproved\Run`, and system tray exit MUST terminate all windows and remove the tray icon cleanly.

### II. Dark-Mode-Only Brutalist Terminal Aesthetic (NON-NEGOTIABLE)
Custom Themia is intentionally **dark-mode only** — no light themes or light-mode toggles SHALL be introduced. All cards default to a crisp dark charcoal terminal palette (`#181818` surface, `#0c890c` header bar, `#22c55e` primary accent, `#16c656` positive / `#ef4444` negative trend sparklines, monospace typography), while exposing full dark-theme presets (`Terminal`, `Domyślny`, `Północ`, `Szkło`, `Amber CRT`, plus persistent `Własny` snapshot) and an integrated dark Color Picker dialog with native Win32 multi-monitor screen eyedropper.

### III. Uniform Card Geometry & Independent Direct Manipulation
All default desktop widget cards (Clock, Weather, Crypto, Forex, Metals, Stocks) MUST share identical default dimensions (`360 × 210 px`) so mixed rows align cleanly. In Edit Mode:
- Resizing a group in any of 8 directions (`N, S, E, W, NE, NW, SE, SW`) MUST NEVER stretch or deform its child widgets; groups wrap columns dynamically without exceeding `group.columns`.
- Individual widgets and standalone windows MUST support independent 8-way resize and double-click corner reset.
- Widget drag-and-drop inside groups MUST use pure pointer/mouse tracking (never WebView2 OLE HTML5 drag) so the cursor remains `grabbing` (never `not-allowed`), squeezing between/onto widgets shifts subsequent items across rows cleanly, and hovering a dragged widget over any group highlights that group with a clear drop banner.
- Entering Edit Mode MUST capture an automatic undo snapshot (`edit_snapshot`) restorable with a single click (`Przywróć sprzed edycji`).

### IV. Multi-Monitor Physical DPI Accuracy & Non-Blocking IPC (NON-NEGOTIABLE)
Window creation, destruction, positioning, ViewBar placement, and hit-testing MUST operate in exact Windows physical pixels (`PhysicalPosition` / `PhysicalSize` scaled by each monitor's `scale_factor`) so multi-monitor setups with heterogeneous DPI behave identically. Every Tauri command that creates or destroys windows MUST be `async` (never blocking the main UI thread), and style-only config changes MUST skip window topology recreation (`window_topology_signature`).

### V. Resilient Zero-Key Live Market & Weather Data
Live data MUST work out of the box without mandatory user API keys:
- Weather & city geocoding via **Open-Meteo** with in-memory TTL caching.
- Market quotes, intraday sparklines, and symbol search via **Yahoo Finance** with automatic **CoinGecko** and **Binance** fallbacks for cryptocurrencies and tokenized precious metals (`XAUT-USD`, `XAGM-USD`), plus strict per-request timeouts so a stalled provider never blocks rendering.

### VI. Strict Automated Quality Gates (NON-NEGOTIABLE)
Both the TypeScript frontend and Rust backend MUST maintain zero-warning quality gates before every commit or release:
- **Frontend**: Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`), **Vite+ (`vp check`)** formatting (**Oxfmt**) & linting (**Oxlint**), **Vitest (`vp test run`)** unit tests, **Fallow** static analysis (`0` dead code, `<= 1%` duplication, zero circular dependencies), and production `vp build`.
- **Backend**: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --offline`, and release binary compilation with `--features custom-protocol` (embedding `dist/` so the release `.exe` never depends on `localhost:1420`).

### VII. Modular Architecture, SRP, DRY & Dependency Injection (NON-NEGOTIABLE)
- **Pure Domain Isolation**: Deterministic geometry (`src/domain/layout.ts`), color math (`src/domain/color.ts`), immutable config mutations (`src/domain/configMutations.ts`), formatters, and ticker parsers MUST remain pure functions isolated from React/DOM/Tauri APIs and verified by unit tests.
- **Dependency Injection**: Frontend hooks and services MUST communicate with Tauri through the injectable `BackendGateway` abstraction (`src/services/backend.ts`) and serialized `createConfigSaveQueue`.
- **Rust SRP Partitioning**: `src-tauri/src/lib.rs` MUST remain a slim composition root delegating to dedicated modules (`state.rs`, `tray.rs`, `config.rs`, `window_manager.rs`, `win_desktop.rs`, `commands/{config_cmd,layout_cmd,data_cmd}.rs`, `providers/{weather,market}.rs`).
- **Modular CSS**: Stylesheets MUST be separated by responsibility (`src/styles/{main,base,desktop,widgets,settings,controls}.css`) with zero dead selectors.

### VIII. Clean-Room Implementation
Custom Themia is a 100% clean-room implementation inspired visually and functionally by desktop widget dashboards; no proprietary binaries or assets from third-party applications SHALL be reverse engineered, decompiled, or redistributed.

## Technical Stack & Platform Constraints

- **Frontend Toolchain**: React 19, TypeScript 5.7+, Vite+ (`vp` — Rolldown bundler, Vitest, Oxlint, Oxfmt), Fallow 3.x, `lucide-react`, bundled monospace fonts (`JetBrains Mono`, `IBM Plex Mono`, `Share Tech Mono`, `Space Mono`).
- **Backend Toolchain**: Rust (GNU toolchain `stable-x86_64-pc-windows-gnu` + WinLibs MinGW UCRT), Tauri v2 (`custom-protocol`), `reqwest` (`native-tls` / Windows Schannel), `tokio`, `serde`, `chrono`, `windows 0.58`.
- **Persistence**: Versioned JSON configuration (`version: 5`) stored at `%APPDATA%\custom-themia\config.json` with automatic idempotent schema migrations (`migrate_config`).
- **Target Platform**: Windows 10 & Windows 11 (x86_64, multi-monitor, mixed DPI, WebView2 runtime).

## Governance

This Constitution is the authoritative engineering baseline for `windows-custom-themia`. Amendments MUST follow semantic versioning (`MAJOR` for removing/redefining a non-negotiable principle, `MINOR` for adding principles or gates, `PATCH` for clarifications). Every feature `spec.md` and `plan.md` MUST include a Constitution Check verifying Principles I–VIII.

**Version**: 1.0.1 | **Ratified**: 2026-12-13 | **Last Amended**: 2026-12-14
