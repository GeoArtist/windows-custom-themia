---
description: "Complete reproducible task breakdown for Custom Themia Windows Desktop Widget Dashboard (v1.0.0)"
---

# Tasks: Custom Themia — Windows Desktop Widget Dashboard

**Input**: Design documents from `/specs/001-custom-themia-widgets/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/config-schema.md](./contracts/config-schema.md), [contracts/ipc-commands-contract.md](./contracts/ipc-commands-contract.md)

**Status Note**: All tasks below are marked `[X]` reflecting the verified v1.0.0 refactored implementation.

---

## Phase 1: Setup & Quality Toolchain

- [X] T001 Configure Vite+ (`vp`), strict TypeScript (`noUncheckedIndexedAccess`), Fallow (`.fallowrc.json`), and `rustfmt.toml` in `package.json`, `vite.config.ts`, `tsconfig.json`, `.fallowrc.json`, and `src-tauri/rustfmt.toml`
- [X] T002 [P] Configure `.gitignore` and PowerShell build wrappers (`build.ps1`, `scripts/build-release.ps1`, `scripts/run-dev.ps1`)
- [X] T003 [P] Configure Tauri v2 capabilities (`src-tauri/capabilities/default.json`), `tauri.conf.json`, app icons (`src-tauri/icons/`), and `custom-protocol` feature in `src-tauri/Cargo.toml`

---

## Phase 2: Pure Domain Layer, DI Gateway & Shared Hooks

- [X] T004 Define canonical card/group dimension constants (`360 × 210 px`, `736 px` 2-col, `368 px` 1-col) and `clampNumber` in `src/domain/constants.ts`
- [X] T005 [P] Implement pure HSV/RGB/HEX color math and hex normalization in `src/domain/color.ts`
- [X] T006 [P] Implement pure layout geometry (`computeEffectiveColumns`, `computeFittedGroupWidth`, 8-way `computeResizedRect`, `computeSlotDropTarget`) in `src/domain/layout.ts`
- [X] T007 [P] Implement pure immutable config mutations (`applyStylePatch`, `selectCustomStyle`, widget/group/view CRUD & moves) in `src/domain/configMutations.ts`
- [X] T008 [P] Implement injectable `BackendGateway` and serialized `createConfigSaveQueue` in `src/services/backend.ts` and wire `useAppConfig`, `useAutoRefresh`, `useWindowAutoSize`, and `beginPointerResize` in `src/hooks/`

---

## Phase 3: Rust Backend Modular Architecture (US1, US2, US3, US4, US5)

- [X] T009 Implement single-instance Mutex, `WS_EX_TOOLWINDOW`, `HWND_BOTTOM` subclassing (`WM_WINDOWPOSCHANGING` + `WM_NCDESTROY` cleanup), Windows font enumeration, autostart registry, and native Win32 multi-monitor pipette overlay (`run_screen_eyedropper`) in `src-tauri/src/win_desktop.rs`
- [X] T010 Implement versioned `AppConfig` v5, defaults (Clock, Weather Olsztyn, Crypto, Forex, Metals, 6 Stocks), idempotent `migrate_config`, and unit tests in `src-tauri/src/config.rs`
- [X] T011 Implement physical-DPI multi-monitor `sync_windows`, `window_topology_signature`, Settings singleton window, and unit tests in `src-tauri/src/window_manager.rs`
- [X] T012 Implement `AppState`, `clean_shutdown`, and drop-hover hit-testing in `src-tauri/src/state.rs`, and Windows System Tray in `src-tauri/src/tray.rs`
- [X] T013 Partition Tauri IPC commands into `src-tauri/src/commands/{config_cmd,layout_cmd,data_cmd}.rs` and wire slim composition root in `src-tauri/src/lib.rs`
- [X] T014 Implement live data providers in `src-tauri/src/providers/{weather,market}.rs` (Open-Meteo + Yahoo Finance + CoinGecko 5s timeout + Binance)

---

## Phase 4: Desktop Windows & Widgets (US1, US2, US3)

- [X] T015 Implement uniform desktop cards (`WidgetCard`, `WidgetRenderer`, `ClockWidget`, `WeatherWidget`, `MarketWidget`, `SparklineChart`) in `src/components/widgets/`
- [X] T016 Implement `GroupWindow`, `useWidgetDrag` (pure pointer drag, `grabbing` cursor, squeeze insertion, cross-group highlight), `StandaloneWidgetWindow`, `ViewBarWindow`, and 8-way `ResizeHandles` in `src/components/group/`

---

## Phase 5: Settings UI, Dark Color Picker & Modular CSS (US4, US5)

- [X] T017 Implement `SettingsWindow`, `SettingsSidebar` (drag-and-drop tree + quick actions), `GeneralSection`, `StyleSection`, `DisplaySection`, `ViewAndGroupSection`, `WidgetDetailSection`, `widget-forms/{Clock,Weather,Market}WidgetForm`, and `AddWidgetCatalog` in `src/components/settings/`
- [X] T018 Implement custom dark `ColorPicker` popover dialog (`ColorField`) with integrated native Win32 pipette in `src/components/settings/ColorPicker.tsx`
- [X] T019 Decompose CSS into 6 focused modules (`src/styles/{main,base,desktop,widgets,settings,controls}.css`) with zero dead selectors and full `var(--accent)` propagation

---

## Phase 6: Verification, Documentation, Spec Kit & Git

- [X] T020 Author 5 Vitest unit test suites (`tests/{color,layout,config-mutations,formatters,backend-gateway}.test.ts`) covering pure domain & DI queue logic
- [X] T021 Author Spec Kit constitution (`.specify/memory/constitution.md`), `specs/001-custom-themia-widgets/*`, `README.md`, and `docs/ARCHITECTURE.md`
- [X] T022 Pass full verification gate (`vp run verify`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --offline`, release `--features custom-protocol`) and initialize clean Git repository

---

## Phase 7: Startup Lifecycle, Single-Instance Settings Activation & Autostart Hardening

- [X] T023 Start minimized to System Tray by default (widgets visible, Settings closed unless `--open-settings`/`--settings`) in `src-tauri/src/lib.rs`
- [X] T024 Replace `FindWindowW`-only second-instance check with Win32 Named Event (`Local\CustomThemiaOpenSettingsEvent`), `AllowSetForegroundWindow(ASFW_ANY)`, background listener, and foreground Settings focus/restore in `src-tauri/src/win_desktop.rs`, `src-tauri/src/window_manager.rs`, and `src-tauri/src/lib.rs`
- [X] T025 Harden Windows autostart (`HKCU\...\Run` with `"<exe>" --autostart`, automatic upgrade for current exe, `StartupApproved\Run` check & override clear, error propagation in `save_app_config`) and add 4 Rust unit tests in `src-tauri/src/win_desktop.rs` and `src-tauri/src/commands/config_cmd.rs`
- [X] T026 Verify `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, 10 Rust unit tests, release `custom-themia.exe` build, live 6-step Windows single-instance E2E test, and update Spec Kit documentation
