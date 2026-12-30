use crate::config::{self, AppConfig, DisplayConfig, MonitorInfo};
use crate::state::AppState;
use crate::win_desktop;
use std::collections::HashSet;
use std::sync::atomic::Ordering;
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};

/// Monitor ID built from its hardware path (falls back to the GDI name), because the
/// order in which Windows lists monitors can change between restarts.
fn stable_monitor_id(device_path: Option<&str>, gdi_name: &str) -> String {
    let hardware = device_path.and_then(|path| {
        let mut parts = path.split('#').skip(1);
        Some(format!("{}_{}", parts.next()?, parts.next()?))
    });
    let source = hardware.unwrap_or_else(|| gdi_name.trim_start_matches(r"\\.\").to_string());
    format!("display-{}", sanitize_label_part(&source))
}

/// Start of a span moved so that it fits the available range; a span longer than
/// the range is aligned to its start, so the header stays reachable.
fn fit_axis(start: i32, length: u32, area_start: i32, area_length: u32) -> i32 {
    let last_start = area_start + area_length as i32 - length as i32;
    start.min(last_start).max(area_start)
}

fn fit_to_work_area(monitor: &MonitorInfo, x: i32, y: i32, width: u32, height: u32) -> (i32, i32) {
    (
        fit_axis(x, width, monitor.work_x, monitor.work_width),
        fit_axis(y, height, monitor.work_y, monitor.work_height),
    )
}

pub fn keep_window_on_monitor(window: &tauri::WebviewWindow, monitor: &MonitorInfo) {
    let (Ok(pos), Ok(size)) = (window.outer_position(), window.outer_size()) else {
        return;
    };
    let (x, y) = fit_to_work_area(monitor, pos.x, pos.y, size.width, size.height);
    if (x, y) != (pos.x, pos.y) {
        let _ = window.set_position(PhysicalPosition::new(x, y));
    }
}

pub fn list_monitors(app: &AppHandle) -> Vec<MonitorInfo> {
    let primary = app.primary_monitor().ok().flatten();
    let monitors = app.available_monitors().unwrap_or_default();

    monitors
        .into_iter()
        .enumerate()
        .map(|(index, m)| {
            let pos = m.position();
            let size = m.size();
            let scale = m.scale_factor();
            let is_primary = primary
                .as_ref()
                .map(|p| {
                    p.position().x == pos.x
                        && p.position().y == pos.y
                        && p.size().width == size.width
                        && p.size().height == size.height
                })
                .unwrap_or(index == 0);
            let raw_name = m
                .name()
                .cloned()
                .unwrap_or_else(|| format!("Display {}", index + 1));
            let label = if is_primary {
                format!("Ekran {} (Główny)", index + 1)
            } else {
                format!("Ekran {}", index + 1)
            };

            let work = m.work_area();
            let device_path = win_desktop::monitor_device_path(&raw_name);

            MonitorInfo {
                id: stable_monitor_id(device_path.as_deref(), &raw_name),
                index,
                name: raw_name,
                label,
                x: pos.x,
                y: pos.y,
                width: size.width,
                height: size.height,
                work_x: work.position.x,
                work_y: work.position.y,
                work_width: work.size.width,
                work_height: work.size.height,
                scale_factor: scale,
                is_primary,
            }
        })
        .collect()
}

pub fn ensure_displays_in_config(app: &AppHandle, cfg: &mut AppConfig) -> Vec<MonitorInfo> {
    let monitors = list_monitors(app);
    merge_displays(&monitors, cfg);
    monitors
}

/// Adds missing monitors to the config. Settings saved under the former
/// index-based key (`monitor-N`) are moved to the stable ID.
fn merge_displays(monitors: &[MonitorInfo], cfg: &mut AppConfig) {
    for m in monitors {
        if !cfg.displays.contains_key(&m.id) {
            if let Some(legacy) = cfg.displays.remove(&format!("monitor-{}", m.index)) {
                cfg.displays.insert(m.id.clone(), legacy);
            }
        }
        cfg.displays
            .entry(m.id.clone())
            .or_insert_with(|| DisplayConfig {
                enabled: m.is_primary,
                view_id: cfg.general.default_view_id.clone(),
                widget_scale: 100,
                show_view_bar: false,
                view_bar_position: "bottom-left".to_string(),
                view_bar_size: "M".to_string(),
                view_bar_show_labels: true,
            });
    }
}

fn sanitize_label_part(input: &str) -> String {
    input
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect()
}

pub fn group_window_label(monitor_id: &str, view_id: &str, group_id: &str) -> String {
    format!(
        "grp__{}__{}__{}",
        sanitize_label_part(monitor_id),
        sanitize_label_part(view_id),
        sanitize_label_part(group_id)
    )
}

pub fn standalone_window_label(monitor_id: &str, view_id: &str, widget_id: &str) -> String {
    format!(
        "wdg__{}__{}__{}",
        sanitize_label_part(monitor_id),
        sanitize_label_part(view_id),
        sanitize_label_part(widget_id)
    )
}

pub fn viewbar_window_label(monitor_id: &str) -> String {
    format!("vbar__{}", sanitize_label_part(monitor_id))
}

#[cfg(windows)]
fn apply_desktop_mode_to_window(window: &tauri::WebviewWindow, pin_mode: &str, edit_mode: bool) {
    if let Ok(hwnd) = window.hwnd() {
        win_desktop::apply_widget_window_mode(hwnd.0 as isize, pin_mode, edit_mode);
    }
}

#[cfg(not(windows))]
fn apply_desktop_mode_to_window(_window: &tauri::WebviewWindow, _pin_mode: &str, _edit_mode: bool) {
}

#[cfg(windows)]
pub fn cleanup_window_subclass(window: &tauri::WebviewWindow) {
    if let Ok(hwnd) = window.hwnd() {
        win_desktop::cleanup_widget_window(hwnd.0 as isize);
    }
}

#[cfg(not(windows))]
pub fn cleanup_window_subclass(_window: &tauri::WebviewWindow) {}

/// Compact structural signature to decide if desktop windows actually need layout sync
/// (so style-only changes like colors/fonts/presets never churn Win32 windows).
pub fn window_topology_signature(cfg: &AppConfig) -> String {
    let mut parts: Vec<String> = Vec::new();
    parts.push(format!(
        "v:{};p:{};e:{}",
        cfg.general.widgets_visible, cfg.general.pin_mode, cfg.general.edit_mode
    ));
    let mut disp_keys: Vec<&String> = cfg.displays.keys().collect();
    disp_keys.sort();
    for k in disp_keys {
        if let Some(d) = cfg.displays.get(k) {
            parts.push(format!(
                "d:{}:{}:{}:{}:{}:{}:{}:{}",
                k,
                d.enabled,
                d.view_id,
                d.widget_scale,
                d.show_view_bar,
                d.view_bar_position,
                d.view_bar_size,
                d.view_bar_show_labels
            ));
        }
    }
    for v in &cfg.views {
        parts.push(format!("vw:{}:{}", v.id, v.name));
        for g in &v.groups {
            parts.push(format!(
                "g:{}:{}:{:.0}:{:.0}:{:.0}:{:?}:{}",
                v.id, g.id, g.x, g.y, g.width, g.height, g.collapsed
            ));
        }
        for sw in &v.standalone_widgets {
            parts.push(format!(
                "sw:{}:{}:{:.0}:{:.0}:{:.0}:{:?}",
                v.id, sw.widget.id, sw.x, sw.y, sw.width, sw.height
            ));
        }
    }
    parts.join("|")
}

pub fn sync_windows(app: &AppHandle, cfg: &AppConfig) {
    let monitors = list_monitors(app);
    let mut desired_labels: HashSet<String> = HashSet::new();
    let edit_mode = cfg.general.edit_mode;

    if cfg.general.widgets_visible {
        for monitor in &monitors {
            let disp = cfg
                .displays
                .get(&monitor.id)
                .cloned()
                .unwrap_or_else(|| DisplayConfig {
                    enabled: monitor.is_primary,
                    view_id: cfg.general.default_view_id.clone(),
                    ..Default::default()
                });

            if !disp.enabled {
                continue;
            }

            let Some(view) = cfg
                .views
                .iter()
                .find(|v| v.id == disp.view_id)
                .or_else(|| cfg.views.first())
            else {
                continue;
            };

            let sf = monitor.scale_factor;
            let scale = (disp.widget_scale as f64 / 100.0).clamp(0.5, 2.0);

            for group in &view.groups {
                let label = group_window_label(&monitor.id, &view.id, &group.id);
                desired_labels.insert(label.clone());

                let target_w_logical = (group.width * scale).max(160.0);
                let phys_w = (target_w_logical * sf).round().max(160.0) as u32;
                let init_h_logical = if group.collapsed { 44.0 } else { 420.0 * scale };
                let init_phys_h = (init_h_logical * sf).round().max(40.0) as u32;
                let existing_window = app.get_webview_window(&label);
                let phys_h = existing_window
                    .as_ref()
                    .and_then(|w| w.outer_size().ok())
                    .map_or(init_phys_h, |size| size.height);
                let (phys_x, phys_y) = fit_to_work_area(
                    monitor,
                    monitor.x + (group.x * sf).round() as i32,
                    monitor.y + (group.y * sf).round() as i32,
                    phys_w,
                    phys_h,
                );

                if let Some(existing) = existing_window {
                    let _ = existing.show();
                    if let Ok(outer) = existing.outer_size() {
                        if (outer.width as i32 - phys_w as i32).abs() > 2 {
                            let _ =
                                existing.set_size(PhysicalSize::new(phys_w, outer.height.max(40)));
                        }
                    }
                    if let Ok(cur_pos) = existing.outer_position() {
                        if (cur_pos.x - phys_x).abs() > 2 || (cur_pos.y - phys_y).abs() > 2 {
                            let _ = existing.set_position(PhysicalPosition::new(phys_x, phys_y));
                        }
                    }
                    apply_desktop_mode_to_window(&existing, &cfg.general.pin_mode, edit_mode);
                } else {
                    let url = format!(
                        "index.html?window=group&monitorId={}&viewId={}&groupId={}",
                        monitor.id, view.id, group.id
                    );
                    let builder =
                        WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
                            .title(&group.title)
                            .decorations(false)
                            .transparent(true)
                            .shadow(false)
                            .resizable(false)
                            .skip_taskbar(true)
                            .focused(false)
                            .inner_size(target_w_logical, init_h_logical);

                    if let Ok(win) = builder.build() {
                        let _ = win.set_size(PhysicalSize::new(phys_w, init_phys_h));
                        let _ = win.set_position(PhysicalPosition::new(phys_x, phys_y));
                        apply_desktop_mode_to_window(&win, &cfg.general.pin_mode, edit_mode);
                    }
                }
            }

            // Standalone (ungrouped) widgets directly inside this view
            for sw in &view.standalone_widgets {
                let label = standalone_window_label(&monitor.id, &view.id, &sw.widget.id);
                desired_labels.insert(label.clone());

                let target_w_logical = (sw.width * scale).max(160.0);
                let init_h_logical = (sw.height.unwrap_or(204.0) * scale).max(80.0);
                let phys_w = (target_w_logical * sf).round().max(160.0) as u32;
                let init_phys_h = (init_h_logical * sf).round().max(80.0) as u32;
                let existing_window = app.get_webview_window(&label);
                let phys_h = existing_window
                    .as_ref()
                    .filter(|_| sw.height.is_none())
                    .and_then(|w| w.outer_size().ok())
                    .map_or(init_phys_h, |size| size.height);
                let (phys_x, phys_y) = fit_to_work_area(
                    monitor,
                    monitor.x + (sw.x * sf).round() as i32,
                    monitor.y + (sw.y * sf).round() as i32,
                    phys_w,
                    phys_h,
                );

                if let Some(existing) = existing_window {
                    let _ = existing.show();
                    if let Ok(outer) = existing.outer_size() {
                        let target_h = sw
                            .height
                            .map(|h| (h * scale * sf).round().max(80.0) as u32)
                            .unwrap_or(outer.height.max(60));
                        if (outer.width as i32 - phys_w as i32).abs() > 2
                            || (sw.height.is_some()
                                && (outer.height as i32 - target_h as i32).abs() > 2)
                        {
                            let _ = existing.set_size(PhysicalSize::new(phys_w, target_h));
                        }
                    }
                    if let Ok(cur_pos) = existing.outer_position() {
                        if (cur_pos.x - phys_x).abs() > 2 || (cur_pos.y - phys_y).abs() > 2 {
                            let _ = existing.set_position(PhysicalPosition::new(phys_x, phys_y));
                        }
                    }
                    apply_desktop_mode_to_window(&existing, &cfg.general.pin_mode, edit_mode);
                } else {
                    let url = format!(
                        "index.html?window=widget&monitorId={}&viewId={}&widgetId={}",
                        monitor.id, view.id, sw.widget.id
                    );
                    let builder =
                        WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
                            .title(&sw.widget.name)
                            .decorations(false)
                            .transparent(true)
                            .shadow(false)
                            .resizable(false)
                            .skip_taskbar(true)
                            .focused(false)
                            .inner_size(target_w_logical, init_h_logical);

                    if let Ok(win) = builder.build() {
                        let _ = win.set_size(PhysicalSize::new(phys_w, init_phys_h));
                        let _ = win.set_position(PhysicalPosition::new(phys_x, phys_y));
                        apply_desktop_mode_to_window(&win, &cfg.general.pin_mode, edit_mode);
                    }
                }
            }

            // Floating view switcher bar per monitor
            let should_show_bar = disp.show_view_bar || (edit_mode && cfg.views.len() > 1);
            if should_show_bar {
                let bar_label = viewbar_window_label(&monitor.id);
                desired_labels.insert(bar_label.clone());

                let (size_mult, bar_h_logical) = match disp.view_bar_size.as_str() {
                    "XL" => (1.28_f64, 52.0_f64),
                    "L" => (1.14_f64, 44.0_f64),
                    _ => (1.0_f64, 38.0_f64),
                };
                let bar_w_logical = if disp.view_bar_show_labels {
                    let char_sum: usize = cfg
                        .views
                        .iter()
                        .map(|v| v.name.chars().count().max(4))
                        .sum();
                    ((cfg.views.len() as f64 * 46.0 + char_sum as f64 * 8.5 + 16.0) * size_mult)
                        .clamp(120.0, 900.0)
                } else {
                    ((cfg.views.len() as f64 * 40.0 + 16.0) * size_mult).clamp(72.0, 480.0)
                };

                let phys_w = (bar_w_logical * sf).round() as u32;
                let phys_h = (bar_h_logical * sf).round() as u32;
                let margin = (20.0 * sf).round() as i32;
                let bottom_margin = (66.0 * sf).round() as i32;

                let (bx, by) = match disp.view_bar_position.as_str() {
                    "bottom-right" => (
                        monitor.x + monitor.width as i32 - phys_w as i32 - margin,
                        monitor.y + monitor.height as i32 - phys_h as i32 - bottom_margin,
                    ),
                    "top-left" => (monitor.x + margin, monitor.y + margin),
                    "top-right" => (
                        monitor.x + monitor.width as i32 - phys_w as i32 - margin,
                        monitor.y + margin,
                    ),
                    _ => (
                        monitor.x + margin,
                        monitor.y + monitor.height as i32 - phys_h as i32 - bottom_margin,
                    ),
                };

                if let Some(existing) = app.get_webview_window(&bar_label) {
                    let _ = existing.set_size(PhysicalSize::new(phys_w, phys_h));
                    let _ = existing.set_position(PhysicalPosition::new(bx, by));
                    let _ = existing.show();
                    apply_desktop_mode_to_window(&existing, &cfg.general.pin_mode, edit_mode);
                } else {
                    let url = format!("index.html?window=viewbar&monitorId={}", monitor.id);
                    if let Ok(win) =
                        WebviewWindowBuilder::new(app, &bar_label, WebviewUrl::App(url.into()))
                            .title("Pasek widoków")
                            .decorations(false)
                            .transparent(true)
                            .shadow(false)
                            .resizable(false)
                            .skip_taskbar(true)
                            .focused(false)
                            .inner_size(bar_w_logical, bar_h_logical)
                            .build()
                    {
                        let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
                        let _ = win.set_position(PhysicalPosition::new(bx, by));
                        apply_desktop_mode_to_window(&win, &cfg.general.pin_mode, edit_mode);
                    }
                }
            }
        }
    }

    // Safely unsubclass and close any group/widget/viewbar windows no longer needed
    for (label, win) in app.webview_windows() {
        if (label.starts_with("grp__") || label.starts_with("wdg__") || label.starts_with("vbar__"))
            && !desired_labels.contains(&label)
        {
            cleanup_window_subclass(&win);
            let _ = win.close();
        }
    }

    let _ = app.emit("config-updated", cfg);
}

const DISPLAY_POLL_INTERVAL: Duration = Duration::from_secs(2);

type MonitorLayout = Vec<(String, [i32; 4], [i32; 4], u64)>;

fn monitor_layout(monitors: &[MonitorInfo]) -> MonitorLayout {
    monitors
        .iter()
        .map(|m| {
            (
                m.id.clone(),
                [m.x, m.y, m.width as i32, m.height as i32],
                [
                    m.work_x,
                    m.work_y,
                    m.work_width as i32,
                    m.work_height as i32,
                ],
                m.scale_factor.to_bits(),
            )
        })
        .collect()
}

/// Re-places all windows after monitors are connected, disconnected or rearranged,
/// which also happens shortly after Windows starts. A new layout has to be seen
/// twice in a row, so intermediate states are skipped.
pub fn start_display_watcher(app: AppHandle, placed_on: &[MonitorInfo]) {
    let mut applied = monitor_layout(placed_on);
    std::thread::spawn(move || {
        let mut previous = applied.clone();
        loop {
            std::thread::sleep(DISPLAY_POLL_INTERVAL);
            let state = app.state::<AppState>();
            if state.allow_exit.load(Ordering::SeqCst) {
                return;
            }
            let monitors = list_monitors(&app);
            let current = monitor_layout(&monitors);
            let is_stable = current == previous;
            previous = current.clone();
            if monitors.is_empty() || !is_stable || current == applied {
                continue;
            }
            applied = current;

            let snapshot = {
                let mut cfg = state.config.lock().unwrap();
                merge_displays(&monitors, &mut cfg);
                cfg.clone()
            };
            let _ = config::save_config(&snapshot);
            sync_windows(&app, &snapshot);
            if let Some(settings) = app.get_webview_window("settings") {
                rescue_settings_window(&settings, &monitors);
            }
        }
    });
}

/// True when enough of the title bar is inside a work area to grab it with the mouse.
fn is_title_bar_reachable(monitors: &[MonitorInfo], x: i32, y: i32, width: u32) -> bool {
    const MIN_VISIBLE_WIDTH: i32 = 160;
    const MIN_VISIBLE_HEIGHT: i32 = 32;
    monitors.iter().any(|m| {
        let visible_width =
            (x + width as i32).min(m.work_x + m.work_width as i32) - x.max(m.work_x);
        visible_width >= MIN_VISIBLE_WIDTH
            && y >= m.work_y
            && y + MIN_VISIBLE_HEIGHT <= m.work_y + m.work_height as i32
    })
}

/// Brings the settings window back when its title bar is off-screen.
fn rescue_settings_window(window: &tauri::WebviewWindow, monitors: &[MonitorInfo]) {
    if window.is_maximized().unwrap_or(false) || window.is_minimized().unwrap_or(false) {
        return;
    }
    let (Ok(pos), Ok(outer), Ok(inner)) = (
        window.outer_position(),
        window.outer_size(),
        window.inner_size(),
    ) else {
        return;
    };
    if is_title_bar_reachable(monitors, pos.x, pos.y, outer.width) {
        return;
    }
    let Some(target) = monitors
        .iter()
        .find(|m| m.is_primary)
        .or_else(|| monitors.first())
    else {
        return;
    };
    let width = outer.width.min(target.work_width);
    let height = outer.height.min(target.work_height);
    let _ = window.set_position(PhysicalPosition::new(
        target.work_x + (target.work_width - width) as i32 / 2,
        target.work_y + (target.work_height - height) as i32 / 2,
    ));
    if (width, height) != (outer.width, outer.height) {
        let _ = window.set_size(PhysicalSize::new(
            width.saturating_sub(outer.width - inner.width),
            height.saturating_sub(outer.height - inner.height),
        ));
    }
}

#[cfg(windows)]
fn focus_window_foreground(window: &tauri::WebviewWindow) {
    if let Ok(hwnd) = window.hwnd() {
        win_desktop::focus_window(hwnd.0 as isize);
    }
}

#[cfg(not(windows))]
fn focus_window_foreground(_window: &tauri::WebviewWindow) {}

pub fn open_settings_window(app: &AppHandle, section: Option<String>) {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.unminimize();
        let _ = win.show();
        rescue_settings_window(&win, &list_monitors(app));
        let _ = win.set_focus();
        focus_window_foreground(&win);
        if let Some(sec) = section {
            let _ = win.emit("settings-navigate", sec);
        }
        return;
    }

    let url = match section {
        Some(sec) => format!("index.html?window=settings&section={sec}"),
        None => "index.html?window=settings".to_string(),
    };

    if let Ok(win) = WebviewWindowBuilder::new(app, "settings", WebviewUrl::App(url.into()))
        .title("Custom Themia — Ustawienia")
        .inner_size(1080.0, 760.0)
        .min_inner_size(860.0, 580.0)
        .center()
        .prevent_overflow()
        .decorations(true)
        .transparent(false)
        .focused(true)
        .build()
    {
        let _ = win.show();
        let _ = win.set_focus();
        focus_window_foreground(&win);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn monitor(index: usize, x: i32, y: i32, width: u32, height: u32) -> MonitorInfo {
        MonitorInfo {
            id: format!("display-{width}x{height}"),
            index,
            name: String::new(),
            label: String::new(),
            x,
            y,
            width,
            height,
            work_x: x,
            work_y: y,
            work_width: width,
            work_height: height - 40,
            scale_factor: 1.0,
            is_primary: x == 0 && y == 0,
        }
    }

    #[test]
    fn monitor_id_uses_hardware_path_and_falls_back_to_gdi_name() {
        let path = r"\\?\DISPLAY#ABC123#5&189c&0&UID45315#{e6f07b5f}";
        assert_eq!(
            stable_monitor_id(Some(path), r"\\.\DISPLAY1"),
            "display-ABC123_5_189c_0_UID45315"
        );
        assert_eq!(stable_monitor_id(None, r"\\.\DISPLAY1"), "display-DISPLAY1");
    }

    #[test]
    fn display_settings_follow_the_monitor_when_order_changes() {
        let mut cfg = AppConfig::default();
        let enabled = cfg.displays.remove("monitor-0").unwrap();
        let disabled = DisplayConfig {
            enabled: false,
            ..enabled.clone()
        };
        cfg.displays.insert("monitor-0".to_string(), disabled);
        cfg.displays.insert("monitor-1".to_string(), enabled);

        merge_displays(
            &[monitor(0, 0, 1440, 2560, 720), monitor(1, 0, 0, 5120, 1440)],
            &mut cfg,
        );
        merge_displays(
            &[monitor(0, 0, 0, 5120, 1440), monitor(1, 0, 1440, 2560, 720)],
            &mut cfg,
        );

        assert_eq!(cfg.displays.len(), 2);
        assert!(cfg.displays["display-5120x1440"].enabled);
        assert!(!cfg.displays["display-2560x720"].enabled);
    }

    #[test]
    fn windows_are_moved_into_the_work_area() {
        let small = monitor(0, 0, 1440, 2560, 720);
        assert_eq!(fit_to_work_area(&small, 100, 1500, 746, 300), (100, 1500));
        assert_eq!(fit_to_work_area(&small, 3565, 1517, 746, 947), (1814, 1440));
        assert_eq!(fit_to_work_area(&small, -50, 1384, 746, 300), (0, 1440));
    }

    #[test]
    fn title_bar_above_the_work_area_is_not_reachable() {
        let monitors = [monitor(0, 0, 0, 2560, 720)];
        assert!(!is_title_bar_reachable(&monitors, 740, -55, 1096));
        assert!(!is_title_bar_reachable(&monitors, 2500, 100, 1096));
        assert!(is_title_bar_reachable(&monitors, -8, 0, 1096));
    }

    #[test]
    fn window_labels_sanitize_special_chars() {
        assert_eq!(
            group_window_label("monitor-0", "home", "group-main"),
            "grp__monitor-0__home__group-main"
        );
        assert_eq!(
            standalone_window_label("monitor:1", "view/2", "w btc"),
            "wdg__monitor_1__view_2__w_btc"
        );
        assert_eq!(viewbar_window_label("monitor-2"), "vbar__monitor-2");
    }

    #[test]
    fn topology_signature_ignores_style_only_changes() {
        let cfg1 = AppConfig::default();
        let mut cfg2 = cfg1.clone();
        cfg2.style.accent_color = "#ff00ff".to_string();
        cfg2.style.header_bg_color = "#112233".to_string();
        assert_eq!(
            window_topology_signature(&cfg1),
            window_topology_signature(&cfg2)
        );
    }

    #[test]
    fn topology_signature_detects_edit_mode_and_group_changes() {
        let cfg1 = AppConfig::default();
        let mut cfg2 = cfg1.clone();
        cfg2.general.edit_mode = true;
        assert_ne!(
            window_topology_signature(&cfg1),
            window_topology_signature(&cfg2)
        );
    }
}
