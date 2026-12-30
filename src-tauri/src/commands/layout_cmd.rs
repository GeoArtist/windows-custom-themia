use crate::config::{self, MarketItem, StandaloneWidget};
use crate::state::{emit_drop_hover_if_changed, find_group_at_phys_point, AppState};
use crate::{win_desktop, window_manager};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State};

/// Outside edit mode only Windows or the app itself moves widget windows (for example
/// when a monitor disconnects), so such moves must not overwrite the saved layout.
fn is_edit_mode(state: &AppState) -> bool {
    state.config.lock().unwrap().general.edit_mode
}

fn monitor_scale(app: &AppHandle, monitor_id: &str) -> f64 {
    window_manager::list_monitors(app)
        .into_iter()
        .find(|m| m.id == monitor_id)
        .map(|m| m.scale_factor)
        .unwrap_or(1.0)
}

fn set_window_physical_size(
    app: &AppHandle,
    label: &str,
    monitor_id: &str,
    width: f64,
    height: f64,
    w_bounds: (f64, f64),
    h_bounds: (f64, f64),
) {
    if let Some(win) = app.get_webview_window(label) {
        let monitors = window_manager::list_monitors(app);
        let monitor = monitors.iter().find(|m| m.id == monitor_id);
        let sf = monitor.map_or(1.0, |m| m.scale_factor);
        let safe_w = (width.clamp(w_bounds.0, w_bounds.1) * sf).round() as u32;
        let safe_h = (height.clamp(h_bounds.0, h_bounds.1) * sf).round() as u32;
        let _ = win.set_size(PhysicalSize::new(safe_w, safe_h));
        if let Some(monitor) = monitor.filter(|_| !is_edit_mode(&app.state::<AppState>())) {
            window_manager::keep_window_on_monitor(&win, monitor);
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn set_window_physical_rect(
    app: &AppHandle,
    label: &str,
    monitor_id: &str,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    w_bounds: (f64, f64),
    h_bounds: (f64, f64),
) {
    let Some(win) = app.get_webview_window(label) else {
        return;
    };
    let monitors = window_manager::list_monitors(app);
    let Some(mon) = monitors.iter().find(|m| m.id == monitor_id) else {
        return;
    };
    let sf = mon.scale_factor;
    let phys_x = mon.x + (x * sf).round() as i32;
    let phys_y = mon.y + (y * sf).round() as i32;
    let phys_w = (width.clamp(w_bounds.0, w_bounds.1) * sf).round() as u32;
    let phys_h = (height.clamp(h_bounds.0, h_bounds.1) * sf).round() as u32;
    let _ = win.set_position(PhysicalPosition::new(phys_x, phys_y));
    let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
}

#[tauri::command]
pub fn save_group_position(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
    view_id: String,
    group_id: String,
) -> Result<(), String> {
    if !is_edit_mode(&state) {
        return Ok(());
    }
    let label = window_manager::group_window_label(&monitor_id, &view_id, &group_id);
    let Some(win) = app.get_webview_window(&label) else {
        return Ok(());
    };
    let Ok(pos) = win.outer_position() else {
        return Ok(());
    };
    let monitors = window_manager::list_monitors(&app);
    let Some(mon) = monitors.iter().find(|m| m.id == monitor_id) else {
        return Ok(());
    };

    let rel_x = (pos.x - mon.x) as f64 / mon.scale_factor;
    let rel_y = (pos.y - mon.y) as f64 / mon.scale_factor;

    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                group.x = rel_x.round();
                group.y = rel_y.round();
            }
        }
        cfg.clone()
    };

    let _ = config::save_config(&snapshot);
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn resize_group_window(
    app: AppHandle,
    monitor_id: String,
    view_id: String,
    group_id: String,
    width: f64,
    height: f64,
) {
    let label = window_manager::group_window_label(&monitor_id, &view_id, &group_id);
    set_window_physical_size(
        &app,
        &label,
        &monitor_id,
        width,
        height,
        (140.0, 2600.0),
        (32.0, 2600.0),
    );
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn set_group_window_rect(
    app: AppHandle,
    monitor_id: String,
    view_id: String,
    group_id: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) {
    let label = window_manager::group_window_label(&monitor_id, &view_id, &group_id);
    set_window_physical_rect(
        &app,
        &label,
        &monitor_id,
        x,
        y,
        width,
        height,
        (160.0, 2600.0),
        (40.0, 2600.0),
    );
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn update_group_rect(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    group_id: String,
    x: f64,
    y: f64,
    width: f64,
    height: Option<f64>,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                group.x = x.round();
                group.y = y.round();
                group.width = width.clamp(200.0, 2400.0).round();
                group.height = height.map(|h| h.clamp(120.0, 2200.0).round());
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn update_group_widget_size(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    group_id: String,
    widget_id: String,
    width: Option<f64>,
    height: Option<f64>,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                if let Some(w) = group.widgets.iter_mut().find(|w| w.id == widget_id) {
                    w.width = width.map(|val| val.clamp(160.0, 1400.0).round());
                    w.height = height.map(|h| h.clamp(100.0, 1200.0).round());
                }
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn reorder_group_widgets(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    group_id: String,
    from_widget_id: String,
    to_widget_id: String,
    position: Option<String>,
) -> Result<(), String> {
    if from_widget_id == to_widget_id {
        return Ok(());
    }
    let place_after = position.as_deref() == Some("after");
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                if let Some(from_idx) = group.widgets.iter().position(|w| w.id == from_widget_id) {
                    let item = group.widgets.remove(from_idx);
                    if let Some(target_idx) =
                        group.widgets.iter().position(|w| w.id == to_widget_id)
                    {
                        let insert_at = if place_after {
                            (target_idx + 1).min(group.widgets.len())
                        } else {
                            target_idx
                        };
                        group.widgets.insert(insert_at, item);
                    } else {
                        group.widgets.push(item);
                    }
                }
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn check_standalone_drop_hover(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
    view_id: String,
    widget_id: String,
) -> Option<String> {
    let label = window_manager::standalone_window_label(&monitor_id, &view_id, &widget_id);
    let Some(win) = app.get_webview_window(&label) else {
        emit_drop_hover_if_changed(&app, &state, None);
        return None;
    };
    let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) else {
        emit_drop_hover_if_changed(&app, &state, None);
        return None;
    };
    let cx = pos.x + (size.width as i32 / 2);
    let cy = pos.y + (size.height as i32 / 2);
    let target = find_group_at_phys_point(&app, &state, &monitor_id, &view_id, None, cx, cy);
    emit_drop_hover_if_changed(&app, &state, target.clone());
    target
}

#[tauri::command]
pub fn check_point_drop_hover(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
    view_id: String,
    from_group_id: String,
    client_x: f64,
    client_y: f64,
) -> Option<String> {
    let glabel = window_manager::group_window_label(&monitor_id, &view_id, &from_group_id);
    let Some(gwin) = app.get_webview_window(&glabel) else {
        emit_drop_hover_if_changed(&app, &state, None);
        return None;
    };
    let Ok(gpos) = gwin.outer_position() else {
        emit_drop_hover_if_changed(&app, &state, None);
        return None;
    };
    let sf = monitor_scale(&app, &monitor_id);
    let phys_x = gpos.x + (client_x * sf).round() as i32;
    let phys_y = gpos.y + (client_y * sf).round() as i32;
    let target = find_group_at_phys_point(
        &app,
        &state,
        &monitor_id,
        &view_id,
        Some(&from_group_id),
        phys_x,
        phys_y,
    );
    emit_drop_hover_if_changed(&app, &state, target.clone());
    target
}

#[tauri::command]
pub fn clear_drop_hover(app: AppHandle, state: State<'_, AppState>) {
    emit_drop_hover_if_changed(&app, &state, None);
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn detach_widget_from_group(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: Option<String>,
    view_id: String,
    group_id: String,
    widget_id: String,
    client_x: Option<f64>,
    client_y: Option<f64>,
) -> Result<(), String> {
    emit_drop_hover_if_changed(&app, &state, None);

    let monitors = window_manager::list_monitors(&app);
    let mon = monitor_id
        .as_deref()
        .and_then(|mid| monitors.iter().find(|m| m.id == mid))
        .or_else(|| monitors.first());

    let drop_phys: Option<(i32, i32)> = match (client_x, client_y, monitor_id.as_deref(), mon) {
        (Some(cx), Some(cy), Some(mid), Some(m)) => {
            let glabel = window_manager::group_window_label(mid, &view_id, &group_id);
            app.get_webview_window(&glabel)
                .and_then(|gwin| gwin.outer_position().ok())
                .map(|gpos| {
                    (
                        gpos.x + (cx * m.scale_factor).round() as i32,
                        gpos.y + (cy * m.scale_factor).round() as i32,
                    )
                })
        }
        _ => None,
    };

    let target_other_group = match (drop_phys, monitor_id.as_deref()) {
        (Some((px, py)), Some(mid)) => {
            find_group_at_phys_point(&app, &state, mid, &view_id, Some(&group_id), px, py)
        }
        _ => None,
    };

    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            let mut extracted = None;
            let mut fallback_x = 60.0;
            let mut fallback_y = 60.0;
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                fallback_x = group.x + group.width + 16.0;
                fallback_y = group.y;
                if let Some(idx) = group.widgets.iter().position(|w| w.id == widget_id) {
                    extracted = Some(group.widgets.remove(idx));
                }
            }
            if let Some(mut w) = extracted {
                w.col_span = 1;
                if let Some(ref target_gid) = target_other_group {
                    if let Some(target_group) = view.groups.iter_mut().find(|g| g.id == *target_gid)
                    {
                        target_group.collapsed = false;
                        target_group.widgets.push(w);
                    }
                } else {
                    let card_w = w.width.unwrap_or(360.0);
                    let card_h = w.height;
                    let (dest_x, dest_y) = match (drop_phys, mon) {
                        (Some((px, py)), Some(m)) => {
                            let rel_x = ((px - m.x) as f64 / m.scale_factor) - (card_w / 2.0);
                            let rel_y = ((py - m.y) as f64 / m.scale_factor) - 40.0;
                            (rel_x, rel_y)
                        }
                        _ => {
                            let offset = (view.standalone_widgets.len() as f64) * 24.0;
                            (fallback_x + offset, fallback_y + offset)
                        }
                    };
                    view.standalone_widgets.push(StandaloneWidget {
                        x: dest_x.round(),
                        y: dest_y.round(),
                        width: card_w.round(),
                        height: card_h,
                        widget: w,
                    });
                }
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    window_manager::sync_windows(&app, &snapshot);
    Ok(())
}

#[tauri::command]
pub async fn save_standalone_position(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
    view_id: String,
    widget_id: String,
) -> Result<bool, String> {
    if win_desktop::is_left_mouse_down() {
        return Ok(false);
    }

    emit_drop_hover_if_changed(&app, &state, None);
    if !is_edit_mode(&state) {
        return Ok(true);
    }

    let label = window_manager::standalone_window_label(&monitor_id, &view_id, &widget_id);
    let Some(win) = app.get_webview_window(&label) else {
        return Ok(true);
    };
    let Ok(pos) = win.outer_position() else {
        return Ok(true);
    };
    let Ok(size) = win.outer_size() else {
        return Ok(true);
    };
    let monitors = window_manager::list_monitors(&app);
    let Some(mon) = monitors.iter().find(|m| m.id == monitor_id) else {
        return Ok(true);
    };

    let rel_x = (pos.x - mon.x) as f64 / mon.scale_factor;
    let rel_y = (pos.y - mon.y) as f64 / mon.scale_factor;
    let center_phys_x = pos.x + (size.width as i32 / 2);
    let center_phys_y = pos.y + (size.height as i32 / 2);

    let target_group_id = find_group_at_phys_point(
        &app,
        &state,
        &monitor_id,
        &view_id,
        None,
        center_phys_x,
        center_phys_y,
    );

    let (snapshot, absorbed) = {
        let mut cfg = state.config.lock().unwrap();
        let mut absorbed = false;
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(ref gid) = target_group_id {
                if let Some(idx) = view
                    .standalone_widgets
                    .iter()
                    .position(|s| s.widget.id == widget_id)
                {
                    let sw = view.standalone_widgets.remove(idx);
                    let mut w = sw.widget;
                    w.width = Some(sw.width);
                    w.height = sw.height;
                    if let Some(group) = view.groups.iter_mut().find(|g| g.id == *gid) {
                        group.collapsed = false;
                        group.widgets.push(w);
                        absorbed = true;
                    }
                }
            } else if let Some(sw) = view
                .standalone_widgets
                .iter_mut()
                .find(|s| s.widget.id == widget_id)
            {
                sw.x = rel_x.round();
                sw.y = rel_y.round();
            }
        }
        (cfg.clone(), absorbed)
    };

    let _ = config::save_config(&snapshot);
    if absorbed {
        window_manager::sync_windows(&app, &snapshot);
    } else {
        let _ = app.emit("config-updated", &snapshot);
    }
    Ok(true)
}

#[tauri::command]
pub fn resize_standalone_window(
    app: AppHandle,
    monitor_id: String,
    view_id: String,
    widget_id: String,
    width: f64,
    height: f64,
) {
    let label = window_manager::standalone_window_label(&monitor_id, &view_id, &widget_id);
    set_window_physical_size(
        &app,
        &label,
        &monitor_id,
        width,
        height,
        (160.0, 2000.0),
        (80.0, 2000.0),
    );
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn set_standalone_window_rect(
    app: AppHandle,
    monitor_id: String,
    view_id: String,
    widget_id: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) {
    let label = window_manager::standalone_window_label(&monitor_id, &view_id, &widget_id);
    set_window_physical_rect(
        &app,
        &label,
        &monitor_id,
        x,
        y,
        width,
        height,
        (160.0, 2000.0),
        (80.0, 2000.0),
    );
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn update_standalone_rect(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    widget_id: String,
    x: f64,
    y: f64,
    width: f64,
    height: Option<f64>,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(sw) = view
                .standalone_widgets
                .iter_mut()
                .find(|s| s.widget.id == widget_id)
            {
                sw.x = x.round();
                sw.y = y.round();
                sw.width = width.clamp(160.0, 1600.0).round();
                sw.height = height.map(|h| h.clamp(100.0, 1600.0).round());
                sw.widget.width = Some(sw.width);
                sw.widget.height = sw.height;
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn resize_viewbar_window(app: AppHandle, monitor_id: String, width: f64, height: f64) {
    let label = window_manager::viewbar_window_label(&monitor_id);
    set_window_physical_size(
        &app,
        &label,
        &monitor_id,
        width,
        height,
        (72.0, 1200.0),
        (30.0, 90.0),
    );
}

#[tauri::command]
pub async fn set_display_view(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
    view_id: String,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        let entry = cfg.displays.entry(monitor_id).or_default();
        entry.view_id = view_id;
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    window_manager::sync_windows(&app, &snapshot);
    Ok(())
}

#[tauri::command]
pub fn update_widget_market_items(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    group_id: String,
    widget_id: String,
    items: Vec<MarketItem>,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                if let Some(widget) = group.widgets.iter_mut().find(|w| w.id == widget_id) {
                    if let Some(market) = widget.market.as_mut() {
                        if let Some(first) = items.first() {
                            market.symbol = first.symbol.clone();
                            market.currency_label = first.currency_label.clone();
                        }
                        market.items = items;
                    }
                }
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}

#[tauri::command]
pub fn toggle_group_collapsed(
    app: AppHandle,
    state: State<'_, AppState>,
    view_id: String,
    group_id: String,
) -> Result<(), String> {
    let snapshot = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(view) = cfg.views.iter_mut().find(|v| v.id == view_id) {
            if let Some(group) = view.groups.iter_mut().find(|g| g.id == group_id) {
                group.collapsed = !group.collapsed;
            }
        }
        cfg.clone()
    };
    config::save_config(&snapshot)?;
    let _ = app.emit("config-updated", &snapshot);
    Ok(())
}
