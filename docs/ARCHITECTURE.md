# Architecture Overview — Custom Themia

## High-Level Design

Custom Themia uses a strict two-process **Tauri v2** desktop architecture separating **OS integration, persistence, and network I/O (Rust)** from **pure domain logic and declarative UI (React + TypeScript)**:

```text
┌──────────────────────────────────────────────────────────────────────────┐
│  React + TypeScript Windows (WebView2, ?window=settings|group|widget|vbar)│
│  ├── src/components/  (Slim views: GroupWindow, SettingsWindow, Widgets) │
│  ├── src/hooks/       (useAppConfig, useAutoRefresh, useWindowAutoSize)  │
│  ├── src/domain/      (Pure math: color, layout, configMutations)        │
│  └── src/services/    (Injectable BackendGateway + serialized save queue)│
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ Tauri IPC (invoke / listen)
┌───────────────────────────────▼──────────────────────────────────────────┐
│  Rust Backend (src-tauri/src/)                                           │
│  ├── lib.rs           (Slim composition root)                            │
│  ├── state.rs         (AppState, clean_shutdown, drop-hover hit-testing) │
│  ├── commands/        (config_cmd, layout_cmd, data_cmd)                 │
│  ├── window_manager.rs(Multi-monitor PhysicalPosition sync & topology)   │
│  ├── win_desktop.rs   (Mutex, HWND_BOTTOM subclass, fonts, Win32 pipette)│
│  ├── tray.rs          (System Tray menu & async handlers)                │
│  ├── config.rs        (%APPDATA% v5 JSON persistence & migrations)       │
│  └── providers/       (Open-Meteo weather; Yahoo / CoinGecko / Binance)  │
└──────────────────────────────────────────────────────────────────────────┘
```

## Key Design Patterns & Principles

1. **Single Responsibility Principle (SRP)**:
   - Every Rust command domain (`config_cmd`, `layout_cmd`, `data_cmd`), lifecycle concern (`state`, `tray`, `window_manager`, `win_desktop`), and provider (`weather`, `market`) lives in its own focused module.
   - Frontend settings forms (`ClockWidgetForm`, `WeatherWidgetForm`, `MarketWidgetForm`), sidebar tree (`SettingsSidebar`), dark color dialog (`ColorPicker`), and pointer drag controller (`useWidgetDrag`) are cleanly decoupled from container windows.
2. **Pure Domain Isolation**:
   - `src/domain/color.ts`, `src/domain/layout.ts`, `src/domain/configMutations.ts`, `src/utils/formatters.ts`, and `src/utils/marketHelpers.ts` have zero React, DOM, or Tauri runtime dependencies and are covered directly by Vitest unit tests (`tests/*.test.ts`).
3. **Dependency Injection & Serialized Persistence**:
   - `src/services/backend.ts` defines the `BackendGateway` interface and `createConfigSaveQueue` so `useAppConfig` accepts injected gateways and rapid UI updates (such as dragging HSV sliders) coalesce cleanly without race conditions.
4. **Window Topology Signature Optimization**:
   - `window_manager::window_topology_signature` compares structural window state before and after `save_app_config`. Style-only changes emit `"config-updated"` directly without destroying or recreating any Win32 window.
5. **Safe Win32 Desktop Anchoring & Eyedropper**:
   - Desktop windows use `SetWindowSubclass` on `WM_WINDOWPOSCHANGING` to remain at `HWND_BOTTOM` and automatically remove their subclass on `WM_NCDESTROY` and prior to shutdown.
   - The screen eyedropper spawns a dedicated thread hosting a `WS_EX_LAYERED` (`alpha = 1`) virtual-screen overlay with a custom monochrome pipette `HCURSOR`, intercepting clicks cleanly across all monitors and sampling exact pixels via `GetPixel(GetDC(0), x, y)` after hiding the overlay.
6. **Stable Monitor Identity & On-Screen Placement**:
   - `list_monitors` builds each monitor ID from its hardware path (`EnumDisplayDevicesW`), because the enumeration order can change between restarts. `merge_displays` moves settings saved under the former `monitor-N` keys.
   - `sync_windows` fits every group and standalone widget into the monitor work area. The correction applies to the window only; the saved position stays unchanged.
   - `start_display_watcher` polls the monitor layout every 2 seconds and re-places windows once a new layout has been seen twice in a row. The poll reads monitors before locking the config, because the monitor query needs the main thread.
   - Widget positions are saved only in edit mode, so moves made by Windows (for example after a monitor disconnects) never overwrite the layout.
