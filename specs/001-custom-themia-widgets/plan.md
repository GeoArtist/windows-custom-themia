# Implementation Plan: Custom Themia — Windows Desktop Widget Dashboard

**Branch**: `001-custom-themia-widgets` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-custom-themia-widgets/spec.md`

## Summary

Deliver a modular, clean-room Windows 10/11 dark-mode desktop widget dashboard (`Custom Themia`) built with **Tauri v2 (Rust)** and **React 19 + TypeScript + Vite+**, verified by **Oxlint**, **Oxfmt**, **strict TypeScript**, **Vitest**, **Fallow**, **rustfmt**, **Clippy**, and **cargo test**. The architecture strictly separates pure domain logic (`src/domain/`), injectable IPC gateway (`src/services/backend.ts`), shared React hooks (`src/hooks/`), focused UI views (`src/components/`), modular CSS (`src/styles/`), and SRP-partitioned Rust modules (`src-tauri/src/{state,tray,config,window_manager,win_desktop,commands,providers}`).

## Technical Context

**Language/Version**: TypeScript 5.7+ (`target: ES2022`, `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noUncheckedIndexedAccess: true`), React 19, Native CSS3, Rust 2021 (`stable-x86_64-pc-windows-gnu`)

**Primary Dependencies**:
- Frontend: `react`, `react-dom`, `@tauri-apps/api`, `lucide-react`, `@fontsource/{jetbrains-mono,ibm-plex-mono,share-tech-mono,space-mono}`
- Dev Toolchain: `vite-plus` (Rolldown, Vitest, Oxlint, Oxfmt), `typescript`, `fallow`, `@vitejs/plugin-react`, `@tauri-apps/cli`, `@types/{node,react,react-dom}`
- Backend: `tauri 2` (`tray-icon`, `image-png`, `custom-protocol`), `serde`, `serde_json`, `reqwest 0.12` (`json`, `native-tls`), `tokio`, `chrono`, `dirs 6`, `windows 0.58`

**Storage**: Versioned JSON file (`version: 5`) at `%APPDATA%\custom-themia\config.json` with automatic idempotent migration (`migrate_config`); in-memory TTL caches (`WeatherCache`, `MarketCache`) and pre-edit undo snapshot (`edit_snapshot`) inside `AppState`

**Testing**:
- Frontend: 5 Vitest unit test suites (`tests/*.test.ts`) verifying color math, 8-way layout geometry, drop-slot hit-testing, immutable config mutations, formatters/ticker parsing, and serialized DI config persistence queue
- Backend: Rust unit tests (`cargo test --offline --lib`) verifying v5 default schema, v4→v5 config migrations, window label sanitization, `window_topology_signature`, CLI launch flags (`--autostart`, `--open-settings`), autostart command formatting/upgrade, and `StartupApproved\Run` byte decoding
- Quality Gate: `vp run verify` + `cargo fmt --check` + `cargo clippy --all-targets -- -D warnings` + `cargo test` + release build (`--features custom-protocol`)

**Target Platform**: Windows 10 / 11 (x86_64, multi-monitor, mixed DPI, WebView2)

**Project Type**: Native desktop multi-window Tauri v2 application (Rust backend + React/TypeScript frontend)

**Performance Goals**: Instant style updates (< 50 ms via `"config-updated"` with zero window recreation), 60 fps pointer drag & 8-way resize, < 100 ms drop-hover highlight feedback, 5 s provider timeout ceiling with automatic fallback

## Constitution Check

| Principle | Status | Verification Evidence |
|-----------|--------|-----------------------|
| **I. Native Windows Desktop-Layer Integration** | PASS | `win_desktop.rs` implements `Local\CustomThemiaSingleInstanceMutex` + `Local\CustomThemiaOpenSettingsEvent` + `AllowSetForegroundWindow` activation, minimized-to-tray cold start, `StartupApproved\Run`-aware `--autostart` registry management, `WS_EX_TOOLWINDOW`, `HWND_BOTTOM` + `WM_WINDOWPOSCHANGING` subclass with `WM_NCDESTROY` cleanup, and `state::clean_shutdown` removes tray icon before exit. |
| **II. Dark-Mode-Only Brutalist Aesthetic** | PASS | Only 5 dark presets + persistent `Własny` (`DARK_THEME_PRESETS`); custom dark `ColorPicker` dialog with native Win32 pipette cursor (`run_screen_eyedropper`). |
| **III. Uniform Card Geometry & Direct Manipulation** | PASS | All widgets default to `360 × 210 px` (`src/domain/constants.ts`); `useWidgetDrag` pure pointer drag with `grabbing` cursor & squeeze insertion; `beginPointerResize` 8-way handles; `edit_snapshot` rollback. |
| **IV. Multi-Monitor Physical DPI & Async IPC** | PASS | `window_manager.rs` & `layout_cmd.rs` use `PhysicalPosition`/`PhysicalSize`; window-syncing commands are `async`; `window_topology_signature` prevents churn on style edits. |
| **V. Resilient Zero-Key Live Data** | PASS | Open-Meteo (`providers/weather.rs`) and Yahoo Finance + CoinGecko (5s timeout) + Binance (`providers/market.rs`) with TTL caches. |
| **VI. Strict Automated Quality Gates** | PASS | `vp run verify` (Oxfmt, Oxlint, strict `tsc`, 19 Vitest tests, Fallow `0` dead code & `< 1%` dupes, `vp build`) + `cargo fmt` + `cargo clippy -D warnings` + 10 Rust unit tests + release `--features custom-protocol`. |
| **VII. Modular Architecture, SRP, DRY & DI** | PASS | Pure `src/domain/`, injectable `BackendGateway`, shared `useWindowAutoSize`/`usePointerResize`/`useAutoRefresh`, split `SettingsSidebar`/`ColorPicker`/`widget-forms`/`WidgetRenderer`, 6 modular CSS files, slim Rust `lib.rs` composition root + `commands/` + `state.rs` + `tray.rs`. |
| **VIII. Clean-Room Implementation** | PASS | 100% original TypeScript, CSS, and Rust code; zero third-party reverse engineering or redistributed proprietary assets. |

**Gate Result**: ALL 8 GATES PASSED.

## Project Structure

### Documentation (this feature)

```text
specs/001-custom-themia-widgets/
├── spec.md                          # User stories, acceptance scenarios & requirements
├── plan.md                          # Architecture & implementation plan (this file)
├── research.md                      # Win32, WebView2, API provider & MinGW toolchain findings
├── data-model.md                    # Rust & TypeScript entities, v5 migrations & state model
├── quickstart.md                    # Dev, verify, test & release build instructions
├── tasks.md                         # Ordered phase-by-phase reproducible task breakdown
├── checklists/
│   └── requirements.md              # Specification & quality gate checklist
└── contracts/
    ├── config-schema.md             # %APPDATA%\custom-themia\config.json v5 contract
    └── ipc-commands-contract.md     # Complete Tauri IPC commands & events contract
```

### Source Code (repository root)

```text
├── package.json                     # Vite+, TypeScript, Fallow & Rust scripts
├── vite.config.ts                   # Vite+ React, Vitest, Oxlint & Oxfmt config
├── tsconfig.json                    # Strict TypeScript compiler configuration
├── .fallowrc.json                   # Fallow dead-code & circular-dependency rules
├── build.ps1                        # Convenience release build wrapper
├── scripts/
│   ├── build-release.ps1            # MinGW GNU + custom-protocol release build
│   └── run-dev.ps1                  # Dev mode launcher
├── docs/
│   └── ARCHITECTURE.md              # Module architecture & data flow overview
├── src/
│   ├── main.tsx                     # Window bootstrap & font imports
│   ├── App.tsx                      # URL-param multi-window router
│   ├── domain/                      # 100% pure, testable domain logic
│   │   ├── constants.ts             # Canonical dimensions, bounds & clampNumber
│   │   ├── color.ts                 # HSV/RGB/HEX conversions & quick swatches
│   │   ├── layout.ts                # Column fit, 8-way resize & drop-slot hit-testing
│   │   └── configMutations.ts       # Pure immutable AppConfig transformations
│   ├── services/
│   │   └── backend.ts               # Injectable BackendGateway + serialized save queue
│   ├── hooks/
│   │   ├── useAppConfig.ts          # Config state hook (DI-ready)
│   │   ├── useAutoRefresh.ts        # Shared interval + force-refresh-data hook
│   │   ├── usePointerResize.ts      # Shared 8-way pointer resize controller
│   │   └── useWindowAutoSize.ts     # Shared ResizeObserver + RAF window sizing
│   ├── defaults/presets.ts          # Dark theme presets & widget catalog templates
│   ├── types/config.ts              # Shared TypeScript IPC & config interfaces
│   ├── utils/
│   │   ├── formatters.ts            # Clock, price & percent formatters
│   │   ├── marketHelpers.ts         # Smart user ticker/alias parser
│   │   └── styleVars.ts             # hexToRgba & per-widget style resolver
│   ├── components/
│   │   ├── group/                   # GroupWindow, StandaloneWidgetWindow, ViewBarWindow, ResizeHandles, useWidgetDrag
│   │   ├── widgets/                 # WidgetRenderer, WidgetCard, ClockWidget, WeatherWidget, MarketWidget, SparklineChart
│   │   └── settings/                # SettingsWindow, SettingsSidebar, Controls, ColorPicker, GeneralSection, StyleSection, DisplaySection, ViewAndGroupSection, WidgetDetailSection, AddWidgetCatalog, widget-forms/*
│   └── styles/                      # Modular native CSS (main, base, desktop, widgets, settings, controls)
├── tests/                           # 5 Vitest unit test suites (19 tests)
└── src-tauri/
    ├── Cargo.toml                   # Tauri v2, native-tls reqwest, windows 0.58, custom-protocol
    ├── rustfmt.toml                 # Rust formatting rules
    └── src/
        ├── main.rs                  # Windows GUI entry point
        ├── lib.rs                   # Slim composition root (setup, tray, single-instance listener & IPC wiring)
        ├── state.rs                 # AppState, clean_shutdown & drop-hover hit-testing
        ├── tray.rs                  # Windows System Tray menu & click handlers
        ├── config.rs                # Config structs, defaults, v4->v5 migration & unit tests
        ├── window_manager.rs        # Multi-monitor PhysicalPosition sync, foreground Settings focus, topology sig & unit tests
        ├── win_desktop.rs           # Mutex + Named Event activation, HWND_BOTTOM subclass, fonts, StartupApproved autostart, Win32 pipette & unit tests
        ├── commands/                # config_cmd.rs, layout_cmd.rs, data_cmd.rs
        └── providers/               # weather.rs (Open-Meteo), market.rs (Yahoo/CoinGecko/Binance)
```
