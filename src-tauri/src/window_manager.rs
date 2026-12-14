use crate::config::{AppConfig, DisplayConfig, MonitorInfo};
use crate::win_desktop;
use std::collections::HashSet;
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder,
};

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

            MonitorInfo {
                id: format!("monitor-{index}"),
                index,
                name: raw_name,
                label,
                x: pos.x,
                y: pos.y,
                width: size.width,
                height: size.height,
                scale_factor: scale,
                is_primary,
            }
        })
        .collect()
}

pub fn ensure_displays_in_config(app: &AppHandle, cfg: &mut AppConfig) -> Vec<MonitorInfo> {
    let monitors = list_monitors(app);
    for m in &monitors {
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
    monitors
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
                let phys_x = monitor.x + (group.x * sf).round() as i32;
                let phys_y = monitor.y + (group.y * sf).round() as i32;

                if let Some(existing) = app.get_webview_window(&label) {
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
                    let init_h_logical = if group.collapsed { 44.0 } else { 420.0 * scale };
                    let init_phys_h = (init_h_logical * sf).round().max(40.0) as u32;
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
                let phys_x = monitor.x + (sw.x * sf).round() as i32;
                let phys_y = monitor.y + (sw.y * sf).round() as i32;

                if let Some(existing) = app.get_webview_window(&label) {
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
