use crate::config::{self, AppConfig, MonitorInfo};
use crate::state::{clean_shutdown, AppState};
use crate::{win_desktop, window_manager};
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn get_config(state: State<'_, AppState>) -> AppConfig {
    let mut cfg = state.config.lock().unwrap().clone();
    cfg.general.autostart = win_desktop::get_autostart();
    cfg
}

#[tauri::command]
pub fn has_edit_snapshot(state: State<'_, AppState>) -> bool {
    state.edit_snapshot.lock().unwrap().is_some()
}

#[tauri::command]
pub async fn save_app_config(
    app: AppHandle,
    state: State<'_, AppState>,
    new_config: AppConfig,
) -> Result<AppConfig, String> {
    let (prev_autostart, prev_edit, prev_sig, prev_cfg_clone) = {
        let guard = state.config.lock().unwrap();
        (
            guard.general.autostart,
            guard.general.edit_mode,
            window_manager::window_topology_signature(&guard),
            guard.clone(),
        )
    };

    if !prev_edit && new_config.general.edit_mode {
        let mut snap = prev_cfg_clone;
        snap.general.edit_mode = false;
        *state.edit_snapshot.lock().unwrap() = Some(snap);
    }

    if new_config.general.autostart != prev_autostart {
        let _ = win_desktop::set_autostart(new_config.general.autostart);
    }

    config::save_config(&new_config)?;
    let next_sig = window_manager::window_topology_signature(&new_config);

    {
        let mut guard = state.config.lock().unwrap();
        *guard = new_config.clone();
    }

    if next_sig != prev_sig {
        window_manager::sync_windows(&app, &new_config);
    } else {
        let _ = app.emit("config-updated", &new_config);
    }

    Ok(new_config)
}

#[tauri::command]
pub async fn revert_edit_session(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppConfig, String> {
    let maybe_snap = state.edit_snapshot.lock().unwrap().clone();
    let Some(mut restored) = maybe_snap else {
        return Err("Brak zapisanego stanu sprzed edycji.".to_string());
    };
    restored.general.edit_mode = false;
    config::save_config(&restored)?;
    {
        let mut guard = state.config.lock().unwrap();
        *guard = restored.clone();
    }
    window_manager::sync_windows(&app, &restored);
    Ok(restored)
}

#[tauri::command]
pub async fn reset_config(app: AppHandle, state: State<'_, AppState>) -> Result<AppConfig, String> {
    let mut fresh = AppConfig::default();
    window_manager::ensure_displays_in_config(&app, &mut fresh);
    config::save_config(&fresh)?;
    {
        let mut guard = state.config.lock().unwrap();
        *guard = fresh.clone();
    }
    window_manager::sync_windows(&app, &fresh);
    Ok(fresh)
}

#[tauri::command]
pub fn export_config_json(state: State<'_, AppState>) -> Result<String, String> {
    let cfg = state.config.lock().unwrap().clone();
    serde_json::to_string_pretty(&cfg).map_err(|e| format!("Błąd eksportu: {e}"))
}

#[tauri::command]
pub async fn import_config_json(
    app: AppHandle,
    state: State<'_, AppState>,
    json: String,
) -> Result<AppConfig, String> {
    let mut parsed: AppConfig =
        serde_json::from_str(&json).map_err(|e| format!("Nieprawidłowy plik JSON: {e}"))?;
    window_manager::ensure_displays_in_config(&app, &mut parsed);
    config::save_config(&parsed)?;
    {
        let mut guard = state.config.lock().unwrap();
        *guard = parsed.clone();
    }
    window_manager::sync_windows(&app, &parsed);
    Ok(parsed)
}

#[tauri::command]
pub fn get_monitors(app: AppHandle) -> Vec<MonitorInfo> {
    window_manager::list_monitors(&app)
}

#[tauri::command]
pub fn get_installed_fonts() -> Vec<String> {
    win_desktop::list_installed_fonts()
}

#[tauri::command]
pub async fn pick_screen_color(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<String>, String> {
    if state
        .picking_color
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Ok(None);
    }

    let app_clone = app.clone();
    let res = tokio::task::spawn_blocking(move || {
        win_desktop::run_screen_eyedropper(move |hex| {
            let _ = app_clone.emit("eyedropper-preview", hex);
        })
    })
    .await
    .map_err(|e| format!("Eyedropper task error: {e}"))?;

    state.picking_color.store(false, Ordering::SeqCst);
    Ok(res)
}

#[tauri::command]
pub async fn open_settings(app: AppHandle, section: Option<String>) {
    window_manager::open_settings_window(&app, section);
}

#[tauri::command]
pub fn trigger_refresh_all(app: AppHandle) {
    let _ = app.emit("force-refresh-data", ());
}

#[tauri::command]
pub async fn quit_app(app: AppHandle) {
    clean_shutdown(&app);
}
