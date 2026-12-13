use crate::config;
use crate::state::{clean_shutdown, AppState};
use crate::window_manager;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};

pub fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_i = MenuItem::with_id(
        app,
        "open_settings",
        "Otwórz ustawienia",
        true,
        None::<&str>,
    )?;
    let edit_i = MenuItem::with_id(
        app,
        "toggle_edit",
        "Przełącz tryb edycji / przesuwania",
        true,
        None::<&str>,
    )?;
    let revert_i = MenuItem::with_id(
        app,
        "revert_edit",
        "Przywróć układ sprzed edycji",
        true,
        None::<&str>,
    )?;
    let vis_i = MenuItem::with_id(
        app,
        "toggle_visible",
        "Pokaż / Ukryj widżety",
        true,
        None::<&str>,
    )?;
    let ref_i = MenuItem::with_id(
        app,
        "refresh_data",
        "Odśwież wszystkie dane",
        true,
        None::<&str>,
    )?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit_i = MenuItem::with_id(app, "quit", "Zakończ Custom Themia", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[&open_i, &edit_i, &revert_i, &vis_i, &ref_i, &sep, &quit_i],
    )?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .menu(&menu)
        .tooltip("Custom Themia — Widżety pulpitu")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let app_clone = app.clone();
            let id = event.id.as_ref().to_string();
            tauri::async_runtime::spawn(async move {
                let state = app_clone.state::<AppState>();
                match id.as_str() {
                    "open_settings" => {
                        window_manager::open_settings_window(&app_clone, None);
                    }
                    "toggle_edit" => {
                        let snapshot = {
                            let mut cfg = state.config.lock().unwrap();
                            if !cfg.general.edit_mode {
                                let mut snap = cfg.clone();
                                snap.general.edit_mode = false;
                                *state.edit_snapshot.lock().unwrap() = Some(snap);
                            }
                            cfg.general.edit_mode = !cfg.general.edit_mode;
                            cfg.clone()
                        };
                        let _ = config::save_config(&snapshot);
                        window_manager::sync_windows(&app_clone, &snapshot);
                    }
                    "revert_edit" => {
                        let maybe_snap = state.edit_snapshot.lock().unwrap().clone();
                        if let Some(mut restored) = maybe_snap {
                            restored.general.edit_mode = false;
                            let _ = config::save_config(&restored);
                            *state.config.lock().unwrap() = restored.clone();
                            window_manager::sync_windows(&app_clone, &restored);
                        }
                    }
                    "toggle_visible" => {
                        let snapshot = {
                            let mut cfg = state.config.lock().unwrap();
                            cfg.general.widgets_visible = !cfg.general.widgets_visible;
                            cfg.clone()
                        };
                        let _ = config::save_config(&snapshot);
                        window_manager::sync_windows(&app_clone, &snapshot);
                    }
                    "refresh_data" => {
                        let _ = app_clone.emit("force-refresh-data", ());
                    }
                    "quit" => {
                        clean_shutdown(&app_clone);
                    }
                    _ => {}
                }
            });
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app_clone = tray.app_handle().clone();
                tauri::async_runtime::spawn(async move {
                    window_manager::open_settings_window(&app_clone, None);
                });
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    Ok(())
}
