# Custom Themia — Windows Desktop Widget Dashboard

A native **Windows 10 / 11 dark-mode desktop widget dashboard** inspired by Themia, built with **Tauri v2 (Rust)**, **React 19**, **TypeScript**, **Vite+ (`vp`)** (Rolldown + Vitest + Oxlint + Oxfmt), and **Fallow** static analysis.

Widgets render directly on your desktop wallpaper as transparent, taskbar-hidden (`WS_EX_TOOLWINDOW`), desktop-anchored (`HWND_BOTTOM`) overlays with multi-monitor physical-DPI positioning, live zero-key weather & market sparklines, full direct-manipulation Edit Mode, and a custom dark Settings app featuring a native Win32 multi-monitor screen eyedropper.

## Preview

### Desktop Dashboard (Clock, Weather, Crypto, Forex, Metals, Stocks & ViewBar)
![Custom Themia desktop widget dashboard](docs/preview-desktop.png)

### Direct-Manipulation Edit Mode (8-Way Resize, Drag-and-Squeeze & Undo)
![Custom Themia desktop edit mode](docs/preview-edit-mode.png)

### Dark Settings & Live Theme Preview
![Custom Themia dark settings and theme customization](docs/preview-settings-style.png)

## Features

- **Native Windows Desktop Layer & Single-Instance Safety** — Frameless transparent WebView2 windows anchored cleanly behind regular applications (`WM_WINDOWPOSCHANGING` subclass with safe `WM_NCDESTROY` cleanup), hidden from the taskbar, protected by a Windows single-instance Mutex, and controlled via the Windows System Tray.
- **Dark-Mode Brutalist Terminal Aesthetic** — Charcoal cards (`#181818`), vibrant accent headers (`#0c890c`), monospace typography (`JetBrains Mono`, `IBM Plex Mono`, `Share Tech Mono`, `Space Mono`, plus all Windows installed fonts), 5 dark presets (`Terminal`, `Domyślny`, `Północ`, `Szkło`, `Amber CRT`), persistent `Własny` snapshot, and global `accentColor` propagation across Settings and desktop windows.
- **Custom Dark Color Picker with Native Win32 Pipette** — Click any color swatch to open a dark HSV/HEX/RGB dialog with an integrated eyedropper that launches a topmost multi-monitor Win32 overlay with a custom pipette cursor, live hover preview, and bit-exact pixel capture (`LPM` / `Space` / `Enter` to pick, `PPM` / `Esc` to cancel).
- **Uniform Default Cards (`360 × 210 px`) & Zero-Key Live Data** — Clock, Weather (Open-Meteo + city geocoding), Crypto (`BTC-USD`, `ETH-USD`), Forex (`USD/PLN`, `EUR/PLN`), Tokenized Metals (`XAUT-USD`, `XAGM-USD`), and individual Stock cards (`NVDA`, `ANT`, `INTC`, `AMD`, `TSLA`, `SPCX`, plus any Yahoo/CoinGecko/Binance symbol) with interactive hoverable SVG sparklines, white min/max dots, vertical timestamps, and `GIEŁDA ZAMKNIĘTA` status badges.
- **Direct-Manipulation Edit Mode & Undo** —
  - Full **8-direction resize** (`N, S, E, W, NE, NW, SE, SW`) on groups, standalone widgets, and individual in-group cards (resizing a group never stretches its child cards; double-clicking any corner snaps a group to its cards or resets a widget to `360 × 210 px`).
  - **Pure pointer drag-and-squeeze** inside groups (`grabbing` cursor, floating ghost pill, glowing insertion bar, row-shifting reorder) and drag-out to detach or transfer directly to another group with live drop-hover highlighting.
  - One-click **session rollback (`Przywróć sprzed edycji`)** restoring the pre-edit snapshot.
- **Multi-Monitor Displays, Views & Floating ViewBar** — Independent per-monitor enable/disable, assigned View, widget scale (`50%–200%`), and a floating ViewBar pill for instant desktop view switching.
- **Stable Placement Across Restarts & Monitor Changes** — Display settings follow the physical monitor, not its position in the Windows display list. Widgets are kept inside the visible work area and return to their saved positions within a few seconds after a monitor is connected, disconnected, or rearranged.

## Development & Verification

### Prerequisites

- [Vite+ (`vp`)](https://viteplus.dev/) (Node.js 22+, pnpm, Rolldown, Vitest, Oxlint, Oxfmt)
- Rust GNU toolchain (`stable-x86_64-pc-windows-gnu` with `clippy` & `rustfmt`)
- WinLibs MinGW POSIX UCRT (`winget install BrechtSanders.WinLibs.POSIX.UCRT`)

### 1. Install Dependencies

```powershell
pnpm install
```

### 2. Run Full Frontend Verification Gate

```powershell
pnpm run verify
```

This runs the complete frontend pipeline:
1. `vp check` — formatting (**Oxfmt**) and linting (**Oxlint**)
2. `tsc --noEmit` — strict **TypeScript** check (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`)
3. `vp test run` — unit tests (**Vitest**)
4. `fallow dead-code && fallow dupes --threshold 1` — zero dead code, zero unused exports/types/dependencies, zero circular dependencies, `< 1%` duplication (**Fallow**)
5. `vp build` — production frontend bundle (`dist/`)

Individual commands:

```powershell
vp check                  # Format & lint check (Oxfmt + Oxlint)
vp check --fix            # Auto-format and auto-fix lint issues
pnpm run typecheck        # Strict TypeScript type checking
pnpm run test             # Run Vitest unit tests (19 tests)
pnpm run fallow           # Full Fallow health, dead-code & duplication summary
pnpm run fallow:check     # Strict dead-code & duplication gate
```

### 3. Run Rust Backend Quality Checks & Unit Tests

```powershell
$mingwBin = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT*" -Recurse -Filter "gcc.exe" | Select-Object -First 1 -ExpandProperty DirectoryName
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$mingwBin;$env:USERPROFILE\.rustup\toolchains\stable-x86_64-pc-windows-gnu\bin;$env:PATH"

cargo fmt --manifest-path src-tauri\Cargo.toml -- --check
cargo clippy --manifest-path src-tauri\Cargo.toml --offline --all-targets -- -D warnings
cargo test --manifest-path src-tauri\Cargo.toml --offline --lib
```

### 4. Build Standalone Release Binary (`custom-themia.exe`)

```powershell
.\build.ps1
```

Produces `src-tauri\target\release\custom-themia.exe` compiled with `--features custom-protocol` (with embedded `dist/` assets). Keep `WebView2Loader.dll` in the same directory when moving the binary.

## Project Structure

```text
├── package.json                     # Vite+, TypeScript, Fallow & Rust verification scripts
├── vite.config.ts                   # Vite+ React, Vitest, Oxlint & Oxfmt configuration
├── tsconfig.json                    # Strict TypeScript compiler configuration
├── .fallowrc.json                   # Fallow dead-code & circular-dependency rules
├── build.ps1                        # Convenience release build shortcut
├── scripts/
│   ├── build-release.ps1            # MinGW GNU + --features custom-protocol release build
│   └── run-dev.ps1                  # Dev mode launcher
├── docs/
│   ├── ARCHITECTURE.md              # Architecture, DI & Win32 integration documentation
│   ├── preview-desktop.png          # Desktop widget dashboard screenshot
│   ├── preview-edit-mode.png        # Direct-manipulation Edit Mode screenshot
│   └── preview-settings-style.png   # Dark Settings & theme preview screenshot
├── src/
│   ├── main.tsx                     # Window bootstrap & bundled monospace fonts
│   ├── App.tsx                      # Multi-window query router (group / widget / viewbar / settings)
│   ├── demo/                        # Deterministic ?demo=1 preview backend & desktop stage
│   ├── domain/                      # Pure, zero-I/O domain modules (fully unit-tested)
│   │   ├── constants.ts             # Canonical dimensions (360x210, 736, 368) & clamps
│   │   ├── color.ts                 # HSV/RGB/HEX conversions & hex normalization
│   │   ├── layout.ts                # Column fitting, 8-way resize & drop-slot hit-testing
│   │   └── configMutations.ts       # Pure immutable AppConfig CRUD & style snapshot helpers
│   ├── services/
│   │   └── backend.ts               # Injectable BackendGateway + serialized save queue
│   ├── hooks/                       # useAppConfig (DI), useAutoRefresh, useWindowAutoSize, usePointerResize
│   ├── defaults/presets.ts          # Dark theme presets & widget catalog entries
│   ├── types/config.ts              # Shared TypeScript interfaces matching Rust serde schemas
│   ├── utils/                       # formatters, marketHelpers, styleVars
│   ├── components/
│   │   ├── group/                   # GroupWindow, StandaloneWidgetWindow, ViewBarWindow, ResizeHandles, useWidgetDrag
│   │   ├── widgets/                 # WidgetRenderer, WidgetCard, ClockWidget, WeatherWidget, MarketWidget, SparklineChart
│   │   └── settings/                # SettingsWindow, SettingsSidebar, Controls, ColorPicker, sections & widget-forms/
│   └── styles/                      # Modular CSS (main, base, desktop, widgets, settings, controls)
├── tests/                           # Vitest unit test suites (color, layout, config-mutations, formatters, backend-gateway)
├── src-tauri/
│   ├── Cargo.toml                   # Tauri v2, native-tls reqwest, windows 0.58, custom-protocol
│   ├── rustfmt.toml                 # Rust formatting rules
│   └── src/
│       ├── lib.rs                   # Slim composition root
│       ├── state.rs                 # AppState, clean_shutdown & drop-hover hit-testing
│       ├── tray.rs                  # Windows System Tray menu & click handlers
│       ├── config.rs                # v5 AppConfig, defaults, idempotent migrations & unit tests
│       ├── window_manager.rs        # Stable monitor IDs, PhysicalPosition sync, display watcher, topology signature & unit tests
│       ├── win_desktop.rs           # Mutex, HWND_BOTTOM subclass, fonts, autostart & Win32 pipette overlay
│       ├── commands/                # config_cmd.rs, layout_cmd.rs, data_cmd.rs
│       └── providers/               # weather.rs (Open-Meteo) & market.rs (Yahoo / CoinGecko / Binance)
├── .specify/                        # GitHub Spec Kit constitution, templates & scripts
└── specs/                           # Spec-Driven Development specs, plan, research, data model, contracts & tasks
```

## Configuration & Storage

User settings are persisted automatically to `%APPDATA%\custom-themia\config.json` (`version: 5`) and can be backed up or restored via **Ustawienia → Ogólne → Eksportuj / Importuj**.

Display settings are stored per physical monitor. Connecting a monitor to a different graphics port can give it a new ID; in that case set it up again in **Ustawienia → Wyświetlacze**.

## Troubleshooting

- **The Settings window is off-screen** — click the tray icon; the window moves back to the primary monitor when its title bar is out of reach.
- **Widgets are missing** — check in **Wyświetlacze** that the monitor is enabled, and in the tray menu that widgets are not hidden (**Pokaż / Ukryj widżety**).
