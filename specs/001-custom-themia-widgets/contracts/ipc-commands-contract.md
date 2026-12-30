# Contract: Tauri IPC Commands & Events

## Commands (`tauri::invoke`)

### Configuration & System (`commands/config_cmd.rs`)
| Command | Arguments | Returns | Notes |
|---------|-----------|---------|-------|
| `get_config` | none | `AppConfig` | Syncs live Windows autostart registry state (`Run` + `StartupApproved\Run`) |
| `has_edit_snapshot` | none | `bool` | Whether a pre-edit rollback snapshot exists |
| `save_app_config` | `{ newConfig: AppConfig }` | `AppConfig` | Async; updates `HKCU\...\Run` (`"<exe>" --autostart`) and propagates registry errors; snapshots on `editMode: false -> true`; skips `sync_windows` when topology unchanged |
| `revert_edit_session` | none | `AppConfig` | Async; restores pre-edit snapshot & exits Edit Mode |
| `reset_config` | none | `AppConfig` | Async; resets to v5 factory defaults |
| `export_config_json` | none | `string` | Pretty-printed JSON export |
| `import_config_json` | `{ json: string }` | `AppConfig` | Async; validates, merges displays, saves & syncs |
| `get_monitors` | none | `MonitorInfo[]` | Enumerates physical monitors with stable hardware IDs, work areas & scale factors |
| `get_installed_fonts` | none | `string[]` | Enumerates installed Windows font families |
| `pick_screen_color` | none | `string \| null` | Async; launches Win32 layered pipette overlay across virtual desktop |
| `open_settings` | `{ section?: string }` | `void` | Async; spawns or unminimizes/shows/focuses Settings window to foreground (also triggered by `Local\CustomThemiaOpenSettingsEvent` on secondary launch) |
| `trigger_refresh_all` | none | `void` | Emits `"force-refresh-data"` to all windows |
| `quit_app` | none | `void` | Async; cleans subclasses, closes windows, removes tray icon, exits |

### Layout, Windows & Drag/Drop (`commands/layout_cmd.rs`)
| Command | Arguments | Returns | Notes |
|---------|-----------|---------|-------|
| `save_group_position` | `{ monitorId, viewId, groupId }` | `void` | Persists logical monitor-relative `(x, y)`; no-op outside edit mode |
| `resize_group_window` | `{ monitorId, viewId, groupId, width, height }` | `void` | Physical-pixel window auto-size |
| `set_group_window_rect` | `{ monitorId, viewId, groupId, x, y, width, height }` | `void` | Live 8-way resize window rect |
| `update_group_rect` | `{ viewId, groupId, x, y, width, height }` | `void` | Commits 8-way resize to config |
| `update_group_widget_size` | `{ viewId, groupId, widgetId, width, height }` | `void` | Commits independent per-widget width/height |
| `reorder_group_widgets` | `{ viewId, groupId, fromWidgetId, toWidgetId, position }` | `void` | Inserts widget `"before"` or `"after"` target, shifting rows |
| `check_standalone_drop_hover` | `{ monitorId, viewId, widgetId }` | `string \| null` | Emits `"group-drop-hover"` if standalone center overlaps a group |
| `check_point_drop_hover` | `{ monitorId, viewId, fromGroupId, clientX, clientY }` | `string \| null` | Emits `"group-drop-hover"` when dragging out of Group A over Group B |
| `clear_drop_hover` | none | `void` | Emits `"group-drop-hover"` with `null` |
| `detach_widget_from_group` | `{ monitorId?, viewId, groupId, widgetId, clientX?, clientY? }` | `void` | Async; moves to hovered Group B or spawns standalone at drop spot |
| `save_standalone_position` | `{ monitorId, viewId, widgetId }` | `boolean` | Async; returns `false` while LPM held; absorbs into overlapping group on release; saves nothing outside edit mode |
| `resize_standalone_window` | `{ monitorId, viewId, widgetId, width, height }` | `void` | Physical-pixel standalone auto-size |
| `set_standalone_window_rect` | `{ monitorId, viewId, widgetId, x, y, width, height }` | `void` | Live 8-way standalone resize |
| `update_standalone_rect` | `{ viewId, widgetId, x, y, width, height }` | `void` | Commits standalone resize |
| `resize_viewbar_window` | `{ monitorId, width, height }` | `void` | Tightly fits floating ViewBar window |
| `set_display_view` | `{ monitorId, viewId }` | `void` | Async; switches active view on display & syncs windows |
| `toggle_group_collapsed` | `{ viewId, groupId }` | `void` | Collapses/expands a group |
| `update_widget_market_items` | `{ viewId, groupId, widgetId, items }` | `void` | Updates ticker item list on a market widget |

### Live Data Providers (`commands/data_cmd.rs`)
| Command | Arguments | Returns | Notes |
|---------|-----------|---------|-------|
| `fetch_weather` | `{ latitude, longitude, unit, windUnit, force? }` | `WeatherData` | Open-Meteo Forecast + TTL cache |
| `search_cities` | `{ query }` | `CitySearchResult[]` | Open-Meteo Geocoding |
| `fetch_market_quote` | `{ symbol, assetType, provider, coingeckoId?, range, force? }` | `MarketQuote` | Yahoo / CoinGecko (5s timeout) / Binance + TTL cache |
| `search_market_symbols` | `{ query }` | `SymbolSearchResult[]` | Yahoo Finance symbol search |

## Emitted Events (`tauri::listen`)

- `"config-updated"` (`AppConfig`) — Broadcast whenever config changes without requiring window recreation.
- `"group-drop-hover"` (`string | null`) — Broadcast when a dragged widget enters or leaves a target group's bounds.
- `"eyedropper-preview"` (`string | null`) — Live `#rrggbb` hex emitted while moving the Win32 pipette cursor.
- `"settings-navigate"` (`string`) — Focuses a specific Settings section (`general`, `style`, `display:<id>`, `group:<v>:<g>`, `widget:<v>:<g>:<w>`, `standalone:<v>:<w>`).
- `"force-refresh-data"` (`()`) — Forces all active weather & market widgets to bypass cache and refetch.
