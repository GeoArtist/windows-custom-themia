# Research & Technical Decisions: Custom Themia

## 1. Windows Desktop Anchoring & Multi-Monitor Safety

- **Decision**: Use `WS_EX_TOOLWINDOW` + `SetWindowPos(..., HWND_BOTTOM)` reinforced via `SetWindowSubclass` intercepting `WM_WINDOWPOSCHANGING` (with automatic `RemoveWindowSubclass` on `WM_NCDESTROY` and explicit cleanup before closing).
- **Rationale**: Setting cross-process `GWLP_HWNDPARENT = Progman` attaches the Tauri window's Win32 input queue to `explorer.exe`, causing deadlocks, hangs on shutdown, and broken drag behavior when switching views. Subclassing `WM_WINDOWPOSCHANGING` keeps widgets reliably on the desktop layer without cross-process queue attachment.
- **Multi-Monitor DPI**: Tauri `LogicalPosition` produced off-screen drift on secondary monitors with non-100% DPI. Using `PhysicalPosition` and `PhysicalSize` computed from each monitor's physical origin `(mon.x, mon.y)` and `mon.scale_factor` guarantees exact placement across 3+ mixed-DPI displays.

## 2. WebView2 Transparent Drag-and-Drop & Cursor Behavior

- **Decision**: Replace HTML5 `draggable` on desktop widget cards with pure Pointer/Mouse tracking (`useWidgetDrag.ts` — `mousedown` → `window.mousemove` → `window.mouseup`).
- **Rationale**: In Windows WebView2, HTML5 `draggable` invokes Windows OLE2 drag-and-drop, which renders a `not-allowed` (🚫) cursor across transparent regions and drops `dragover`/`drop` events unpredictably. Pure pointer tracking retains mouse capture across window boundaries, maintains `cursor: grabbing` everywhere, supports pixel-accurate squeeze insertion bars, and converts viewport `(clientX, clientY)` to exact physical coordinates via `group_window.outer_position() + client * scale_factor`.
- **Standalone Drag Settle**: Windows `startDragging()` posts `WM_NCLBUTTONDOWN` asynchronously. Checking `GetAsyncKeyState(VK_LBUTTON)` in `save_standalone_position` ensures a widget paused over a Group stays highlighted without being prematurely absorbed until LPM is actually released.

## 3. Native Win32 Multi-Monitor Eyedropper

- **Decision**: Replace `<input type="color">` with a custom dark `ColorPicker` dialog containing an integrated pipette button backed by a native Win32 topmost layered overlay (`WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED`, `LWA_ALPHA = 1`) spanning `(SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN)` with a custom 32×32 monochrome pipette `HCURSOR` (`CreateIconIndirect`, hotspot `(1, 30)`).
- **Rationale**: Chromium's built-in EyeDropper API inside `<input type="color">` fails silently in Windows WebView2. The Win32 layered overlay displays a high-contrast pipette cursor across all monitors, intercepts clicks so underlying apps are not triggered, streams live hover previews via `"eyedropper-preview"`, and hides for 25 ms before final `GetPixel(GetDC(0), x, y)` so the returned `#rrggbb` is bit-exact.

## 4. Zero-Key Market & Weather Data Providers

- **Weather**: Open-Meteo Forecast API + Geocoding API — free, fast, zero API keys, full WMO weather code mapping.
- **Market Data**: Yahoo Finance chart/search API handles stocks (`NVDA`, `ANT`, `INTC`, `AMD`, `TSLA`, `SPCX`, `CDR.WA`), forex (`USDPLN=X`, `EURPLN=X`), crypto (`BTC-USD`, `ETH-USD`), and futures (`GC=F`, `SI=F`). CoinGecko (5 s timeout) handles tokenized metals (`tether-gold`, `matrixdock-silver`) with automatic fallback to futures (`GC=F` / `SI=F`) and Binance for USDT crypto pairs.

## 5. Windows GNU + MinGW Build Pipeline

- **Decision**: Compile Rust with `stable-x86_64-pc-windows-gnu` + WinLibs MinGW POSIX UCRT (`gcc.exe`), `reqwest` configured with `native-tls` (Windows Schannel, avoiding C/ring builds), and `--features custom-protocol` on release builds.
- **Rationale**: Works cleanly without requiring Visual Studio C++ Build Tools (`cl.exe`), supports `rustfmt`, `clippy`, `cargo test`, and produces a standalone release binary (`custom-themia.exe`) with embedded frontend assets (`dist/`).

## 6. Minimized Cold Start, Single-Instance Activation & Windows Autostart

- **Decision**: Cold launch creates desktop widget windows and the System Tray icon without opening the Settings window (unless `--open-settings` or `--settings` is passed). Secondary launches acquire `Local\CustomThemiaSingleInstanceMutex`, detect `ERROR_ALREADY_EXISTS`, transfer foreground activation with `AllowSetForegroundWindow(ASFW_ANY)`, signal an auto-reset Win32 Named Event (`Local\CustomThemiaOpenSettingsEvent`), and exit immediately. A dedicated background thread in the primary instance waits on `WaitForSingleObject(..., INFINITE)` and dispatches `open_settings_window` (which spawns or unminimizes/shows/focuses the Settings window via `ShowWindow` + `BringWindowToTop` + `SetForegroundWindow`).
- **Rationale**: Relying on `FindWindowW` in the second process fails whenever the Settings window was closed (destroyed while the app stays alive in the tray) or never created at cold startup. A kernel Named Event works across any `.exe`, shortcut, or taskbar/Start Menu launch with zero race window, zero extra crates, and instant foreground activation. Passing `--autostart` in `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\CustomThemia` prevents duplicate autostart invocations from popping Settings open, while checking and clearing `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run\CustomThemia` keeps the Settings toggle truthful with Windows Task Manager Startup Apps.
