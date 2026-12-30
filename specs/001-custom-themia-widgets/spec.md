# Feature Specification: Custom Themia — Windows Desktop Widget Dashboard

**Feature Branch**: `001-custom-themia-widgets`

**Created**: 2026-12-13

**Status**: Implemented (v1.0.0)

**Input**: Build a custom Windows 10/11 dark-mode desktop widget dashboard inspired by Themia using Tauri v2 (Rust + React + TypeScript), featuring transparent desktop-anchored widget groups, standalone widgets, multi-monitor views with floating ViewBar, live Clock/Weather/Crypto/Forex/Metals/Stocks cards with sparklines, direct-manipulation Edit Mode (8-way resize, pointer drag-and-squeeze reordering, cross-group drop highlight, undo snapshot), and a full Settings app with dark presets, live preview, and native Win32 multi-monitor eyedropper.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Desktop Widget Dashboard & Live Data (Priority: P1)

A Windows 10/11 user wants an always-available dark terminal-style widget dashboard pinned cleanly to their desktop wallpaper (behind normal app windows, hidden from the taskbar), showing real-time Clock, local Weather (Olsztyn default via Open-Meteo), Crypto (`BTC-USD`, `ETH-USD`), Forex (`USD/PLN`, `EUR/PLN`), Tokenized Metals (`XAUT-USD`, `XAGM-USD`), and individual full-sized Stock cards (`NVDA`, `ANT`, `INTC`, `AMD`, `TSLA`, `SPCX`) with interactive SVG sparklines.

**Why this priority**: Rendering accurate, live, uniform desktop cards without cluttering the taskbar or blocking regular Windows work is the core product value.

**Independent Test**: Launch `custom-themia.exe` and verify the two default 2-column groups (`Group` with 8 widgets and `Akcje` with 6 stock cards) render cleanly on the desktop at uniform `360 × 210 px` card dimensions with live data, min/max sparkline markers, vertical timestamps, hover price tooltips, and `GIEŁDA ZAMKNIĘTA` badges when markets are closed.

**Acceptance Scenarios**:

1. **Given** `custom-themia.exe` starts for the first time, **When** no `%APPDATA%\custom-themia\config.json` exists, **Then** a v5 default configuration is created with `Group` (Clock, Weather Olsztyn, BTC, ETH, USD/PLN, EUR/PLN, XAUT, XAGM) and `Akcje` (NVDA, ANT, INTC, AMD, TSLA, SPCX), all sized `360 × 210 px` inside `736 px` 2-column groups, and the app starts minimized to the System Tray (desktop widgets visible, Settings window closed unless `--open-settings`/`--settings` is passed).
2. **Given** `custom-themia.exe` is already running (whether Settings was never opened, closed to tray, minimized, or behind other windows), **When** the user launches `custom-themia.exe` again from any `.exe`, shortcut, or icon without `--autostart`, **Then** the Windows single-instance Mutex detects the existing instance, grants foreground activation (`AllowSetForegroundWindow`), signals `Local\CustomThemiaOpenSettingsEvent`, and exits immediately while the running instance opens, restores, and focuses the Settings window without duplicating the app. If the second launch includes `--autostart`, it exits silently without opening Settings.
3. **Given** normal desktop mode (`editMode = false`, `pinMode = "desktop"`), **When** the user switches to other Windows applications, **Then** widget windows remain cleanly behind application windows, never appear in the taskbar (`WS_EX_TOOLWINDOW`), and collapse/expand smoothly via the group header chevron button.
4. **Given** a market quote loads via Yahoo Finance, CoinGecko, or Binance, **When** the card renders, **Then** it displays the percentage change badge, formatted price and currency, optional `GIEŁDA ZAMKNIĘTA` status pill, and an interactive hoverable SVG sparkline with white min/max dots and vertical start/end timestamps.

---

### User Story 2 — Direct-Manipulation Edit Mode (Resize, Squeeze, Group Drop, Undo) (Priority: P1)

The user wants to toggle Edit Mode from Settings or the System Tray and freely rearrange their desktop layout directly on the wallpaper: drag groups, resize groups and individual widgets from all 8 edges/corners without distorting sibling cards, squeeze widgets into any slot inside a group (shifting remaining cards across rows), pull widgets out into standalone windows or directly into another group with live drop highlighting, and undo the entire edit session with one click.

**Why this priority**: Effortless visual customization of desktop layout is essential to making the dashboard personal and practical across daily workflows.

**Independent Test**: Enable Edit Mode, resize a group from left/top/corners (confirming child cards keep their own dimensions and wrap columns cleanly), drag a card onto another card's left/right half (confirming `grabbing` cursor, insertion bar, and row-shifting reorder), drag a card out onto another group (confirming bright accent highlight banner), and click `Przywróć sprzed edycji` to restore the pre-edit snapshot.

**Acceptance Scenarios**:

1. **Given** Edit Mode is enabled, **When** the user drags a widget inside a group, **Then** the cursor stays `grabbing` (never `not-allowed`), a floating ghost pill shows the target action (`Wciśnij przed/po: ...`), a glowing insertion bar marks the exact drop slot, and releasing shifts all subsequent widgets across rows cleanly.
2. **Given** Edit Mode is enabled, **When** the user drags a standalone widget or a widget pulled from Group A over Group B, **Then** Group B illuminates immediately with an accent border, translucent overlay, and `"UPUŚĆ TUTAJ, ABY DODAĆ DO GRUPY"` banner; releasing LPM adds the widget to Group B (never absorbing prematurely while LPM is held).
3. **Given** Edit Mode is enabled, **When** the user drags any of the 8 resize handles (`N, S, E, W, NE, NW, SE, SW`) on a group, standalone widget, or in-group widget, **Then** dimensions update smoothly in real time without stretching child widgets; double-clicking a corner snaps a group tightly to its widgets or resets a widget to `360 × 210 px`.
4. **Given** the user made layout edits during Edit Mode, **When** they click `Przywróć sprzed edycji` (in the group header, settings sidebar, or tray menu), **Then** the pre-edit configuration snapshot is restored atomically and Edit Mode turns off.

---

### User Story 3 — Multi-Monitor Displays, Views & Floating ViewBar (Priority: P2)

A user with multiple Windows monitors (potentially with mixed DPI scaling) wants to enable/disable widgets per display, assign different Views (`Home`, `Widok 2`, etc.) to each monitor, scale widgets (`50%–200%`), and switch Views directly on any monitor via a floating ViewBar pill.

**Why this priority**: Multi-monitor setups are standard for power users; physical-DPI accuracy prevents clipped or off-screen widgets.

**Independent Test**: Configure 2+ monitors in `Wyświetlacze`, enable ViewBar on an active monitor, switch Views from both the Settings dropdown and the desktop ViewBar, and adjust `Skala widżetów` to verify exact physical-pixel positioning and crisp scaling.

**Acceptance Scenarios**:

1. **Given** multiple displays are detected by Windows, **When** the user opens `Wyświetlacze`, **Then** an interactive monitor map displays every physical monitor with resolution, primary badge, enable toggle, active View selector, widget scale stepper, and ViewBar position/size/label controls.
2. **Given** ViewBar is enabled on a monitor, **When** the user clicks another View pill on the desktop ViewBar (or changes the View dropdown in Settings), **Then** the desktop windows for that monitor sync immediately without freezing or preventing clean app shutdown.
3. **Given** widgets are placed on a monitor, **When** Windows lists the monitors in a different order after a restart or the monitor layout changes, **Then** widgets stay assigned to the same physical monitor, remain inside its work area, and keep their saved positions.

---

### User Story 4 — Dark Theme Customization & Native Win32 Eyedropper (Priority: P2)

The user wants full control over the dark visual style (presets `Terminal`, `Domyślny`, `Północ`, `Szkło`, `Amber CRT`, plus persistent `Własny`), accent color (`Kolor podstawowy`), Windows installed fonts, card/header colors & opacity, borders, corner radius, gaps, chart colors, and per-widget overrides—complete with a dark Color Picker dialog containing a working multi-monitor screen eyedropper with a real pipette cursor.

**Why this priority**: Visual cohesion with the user's wallpaper and desktop setup is a defining feature of a Themia-like dashboard.

**Independent Test**: Switch between built-in dark presets and back to `Własny` (verifying custom settings are preserved), open any color swatch to display the custom dark Color Picker dialog, activate the pipette icon (verifying the custom white/black pipette cursor across all monitors and live color preview), pick a pixel with LPM, and confirm `Kolor podstawowy` updates Settings, group icons, ViewBar active tab, Weather icons, and edit handles live.

**Acceptance Scenarios**:

1. **Given** the user modifies any style parameter, **When** they switch to a built-in preset (e.g., `Szkło`) and later click `Własny`, **Then** their previously customized palette (`customSnapshot`) is restored intact.
2. **Given** the user clicks any color swatch in Settings, **When** the custom dark Color Picker dialog opens, **Then** they can drag the 2D Saturation/Value box, drag the Hue slider, edit HEX/R/G/B inputs, pick quick swatches, or click the integrated Pipeta button.
3. **Given** the user clicks the Pipeta button inside the Color Picker dialog, **When** they move the mouse across any monitor, **Then** a native Win32 topmost layered overlay displays a crisp pipette cursor, streams live pixel hex previews to the dialog, captures the exact underlying pixel on LPM/Space/Enter without clicking underlying apps, and cancels cleanly on PPM/Esc.

---

### User Story 5 — Configurable Widget Catalog, Tree Management & System Tray (Priority: P3)

The user wants to add new customizable widgets (Clock, Weather with city geocoding, Stock/Crypto/Forex/Metal with ticker autocomplete and Yahoo search) into any group or as standalone cards, drag-and-drop items in the Settings sidebar tree, export/import JSON backups, toggle Windows autostart, and control or exit the app cleanly via the Windows System Tray.

**Why this priority**: Extensibility and clean operational lifecycle make the app viable for daily long-term desktop use.

**Independent Test**: Add a new stock widget via `+ Dodaj widżet` by typing a ticker (e.g., `AAPL` or `SOL`), drag it between groups and views in the sidebar tree, export/import config JSON, and quit cleanly via Tray → `Zakończ Custom Themia` (confirming zero zombie tray icons or background processes).

**Acceptance Scenarios**:

1. **Given** the user opens `+ Dodaj widżet` or edits a Market widget, **When** they type a stock alias/ticker (`NVDA`, `Anthropic`, `CDR.WA`), crypto (`SOL`), forex (`GBP/PLN`), or metal (`XAUT`, `XAGM`), **Then** `parseUserTickerInput` resolves the symbol, currency, decimals, and provider automatically, with live Yahoo symbol search available on demand.
2. **Given** the user toggles Windows autostart in Settings → Ogólne, **When** enabled, **Then** `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\CustomThemia` is written as `"<exe>" --autostart` (clearing any stale `StartupApproved\Run` disable override) and `get_autostart` verifies both the `Run` value and `StartupApproved\Run` enabled state; existing release `Run` entries without `--autostart` are upgraded automatically on launch.
3. **Given** the user selects `Zakończ Custom Themia` from the System Tray or Settings, **When** shutdown executes, **Then** all desktop window subclasses are safely removed, all WebView windows close, the tray icon is removed via `remove_tray_by_id`, and the process exits cleanly.

---

### Edge Cases

- **WebView2 OLE drag `not-allowed` cursor**: Avoided completely by using pure pointer/mouse events (`useWidgetDrag.ts`) instead of HTML5 `draggable` on desktop cards.
- **Premature standalone widget absorption during pause**: Prevented via Win32 `GetAsyncKeyState(VK_LBUTTON)` check in `save_standalone_position`.
- **v4 → v5 config migration**: Existing `config.json` files with `680 px` 2-column groups or `333/336 px` standalone widgets automatically migrate to `736 px` / `360 px` (`version: 5`) so 2-column layouts never unexpectedly wrap to 1 column.
- **Rapid color picker drags**: Serialized via `createConfigSaveQueue` so only the latest snapshot hits disk/IPC in order, preventing stale state flashes.
- **Controlled numeric steppers**: Local string draft state allows clearing inputs completely and typing multi-digit numbers freely before committing on valid range / Enter / blur.
- **Offline/slow provider**: CoinGecko uses a 5s timeout with automatic Yahoo Finance fallback (`SI=F` for `XAGM-USD`, `GC=F` for `XAUT-USD`).
- **Relaunching `.exe` when Settings is closed or minimized**: Using `FindWindowW` alone fails once the Settings window is destroyed (closed to tray) or not created at cold startup. An auto-reset Win32 Named Event (`Local\CustomThemiaOpenSettingsEvent`) plus `AllowSetForegroundWindow(ASFW_ANY)` wakes the running instance reliably in all states (closed, minimized, or backgrounded) while `--autostart` launches never trigger Settings.
- **Windows Startup Apps override**: Checking and clearing `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run\CustomThemia` ensures the autostart toggle reflects real Windows login behavior even if previously disabled in Task Manager.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The application MUST run as a native Windows Tauri v2 desktop binary (`custom-themia.exe`) that always starts minimized to the System Tray (desktop widgets visible, Settings closed unless `--open-settings`/`--settings` is passed), with single-instance Mutex protection (`Local\CustomThemiaSingleInstanceMutex`) and Win32 Named Event activation (`Local\CustomThemiaOpenSettingsEvent`) so launching any `.exe`/shortcut/icon opens, restores, and focuses Settings on the running instance (except `--autostart`, which exits silently).
- **FR-002**: Desktop windows (`grp__*`, `wdg__*`, `vbar__*`) MUST use physical-pixel multi-monitor positioning, transparent frameless WebView2 chrome, `WS_EX_TOOLWINDOW`, and desktop Z-order anchoring (`HWND_BOTTOM` subclass removed cleanly on `WM_NCDESTROY`).
- **FR-003**: All default widget cards (Clock, Weather, Market) MUST default to `360 × 210 px` with full 8-way independent resize (`N, S, E, W, NE, NW, SE, SW`) and corner double-click reset.
- **FR-004**: Group resizing MUST NOT deform child widgets; columns MUST fit dynamically up to `group.columns` and wrap smoothly when narrowed.
- **FR-005**: In-group widget dragging MUST use pure pointer tracking with `grabbing` cursor, live ghost preview, glowing squeeze insertion bars, row-shifting reorder (`reorder_group_widgets`), and outside-drop detach or direct cross-group transfer.
- **FR-006**: Hovering a dragged standalone or cross-group widget over any Group MUST emit `"group-drop-hover"` and display a highlighted drop banner on the target Group.
- **FR-007**: Entering Edit Mode MUST snapshot the pre-edit configuration and allow full one-click rollback (`revert_edit_session`).
- **FR-008**: The app MUST provide dark-only presets plus persistent `Własny` (`customSnapshot`), global `accentColor` propagation across Settings and all desktop windows, Windows installed font enumeration, and a custom dark Color Picker dialog with a Win32 multi-monitor screen eyedropper (`pick_screen_color`) displaying a pipette cursor.
- **FR-009**: Weather widgets MUST fetch live conditions and geocoding via Open-Meteo; Market widgets MUST fetch quotes, sparklines, and search results via Yahoo Finance with CoinGecko/Binance fallbacks.
- **FR-010**: Configuration MUST persist to `%APPDATA%\custom-themia\config.json` (`version: 5`) with automatic migration from earlier versions plus JSON export/import and Windows autostart registry toggling (`HKCU\...\Run` with `"<exe>" --autostart` and `StartupApproved\Run` awareness).

### Non-Functional Requirements

- **NFR-001**: All frontend code MUST pass `vp run verify` (`vp check`, `tsc --noEmit`, `vp test run`, `fallow dead-code`, `fallow dupes --threshold 1`, `vp build`) with 0 errors.
- **NFR-002**: All Rust code MUST pass `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --offline`, and release compilation with `--features custom-protocol`.
- **NFR-003**: Style-only updates MUST emit `"config-updated"` without destroying or recreating desktop windows.

## Success Criteria *(mandatory)*

- **SC-001**: 100% of unit test suites (19 Vitest frontend tests + 10 Rust `cargo test` tests) pass cleanly.
- **SC-002**: Fallow reports `0` dead files, `0` unused exports/types/dependencies, `0` circular dependencies, and `< 1%` code duplication.
- **SC-003**: Release binary `src-tauri/target/release/custom-themia.exe` launches standalone without a dev server and serves all embedded assets via Tauri `custom-protocol`.
