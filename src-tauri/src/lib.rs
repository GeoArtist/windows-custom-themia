mod commands;
mod config;
mod providers;
mod state;
mod tray;
mod win_desktop;
mod window_manager;

use commands::{config_cmd, data_cmd, layout_cmd};
use state::AppState;
use std::sync::atomic::Ordering;
use std::time::Duration;
use tauri::{Manager, RunEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if !win_desktop::acquire_single_instance_lock() {
        return;
    }

    let initial_config = config::load_config();
    let http = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .expect("Failed building HTTP client");

    let app = tauri::Builder::default()
        .manage(AppState::new(initial_config, http))
        .setup(|app| {
            tray::setup_tray(app)?;
            win_desktop::ensure_autostart_args();

            let app_for_activate = app.handle().clone();
            win_desktop::start_single_instance_listener(move || {
                let handle = app_for_activate.clone();
                if handle.state::<AppState>().allow_exit.load(Ordering::SeqCst) {
                    return;
                }
                tauri::async_runtime::spawn(async move {
                    window_manager::open_settings_window(&handle, None);
                });
            });

            let state = app.state::<AppState>();
            let (snapshot, monitors) = {
                let mut cfg = state.config.lock().unwrap();
                cfg.general.autostart = win_desktop::get_autostart();
                let monitors = window_manager::ensure_displays_in_config(app.handle(), &mut cfg);
                let _ = config::save_config(&cfg);
                (cfg.clone(), monitors)
            };

            window_manager::sync_windows(app.handle(), &snapshot);
            window_manager::start_display_watcher(app.handle().clone(), &monitors);
            if win_desktop::should_open_settings_on_launch() {
                window_manager::open_settings_window(app.handle(), None);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            config_cmd::get_config,
            config_cmd::has_edit_snapshot,
            config_cmd::save_app_config,
            config_cmd::revert_edit_session,
            config_cmd::reset_config,
            config_cmd::export_config_json,
            config_cmd::import_config_json,
            config_cmd::get_monitors,
            config_cmd::get_installed_fonts,
            config_cmd::pick_screen_color,
            config_cmd::open_settings,
            config_cmd::trigger_refresh_all,
            config_cmd::quit_app,
            layout_cmd::save_group_position,
            layout_cmd::resize_group_window,
            layout_cmd::set_group_window_rect,
            layout_cmd::update_group_rect,
            layout_cmd::update_group_widget_size,
            layout_cmd::reorder_group_widgets,
            layout_cmd::check_standalone_drop_hover,
            layout_cmd::check_point_drop_hover,
            layout_cmd::clear_drop_hover,
            layout_cmd::detach_widget_from_group,
            layout_cmd::save_standalone_position,
            layout_cmd::resize_standalone_window,
            layout_cmd::set_standalone_window_rect,
            layout_cmd::update_standalone_rect,
            layout_cmd::resize_viewbar_window,
            layout_cmd::set_display_view,
            layout_cmd::toggle_group_collapsed,
            layout_cmd::update_widget_market_items,
            data_cmd::fetch_weather,
            data_cmd::search_cities,
            data_cmd::fetch_market_quote,
            data_cmd::search_market_symbols,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::ExitRequested { api, .. } = event {
            let state = app_handle.state::<AppState>();
            if !state.allow_exit.load(Ordering::SeqCst) {
                api.prevent_exit();
            }
        }
    });
}
