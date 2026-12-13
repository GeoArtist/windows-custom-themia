use crate::config::AppConfig;
use crate::providers::market::MarketCache;
use crate::providers::weather::WeatherCache;
use crate::window_manager;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub struct AppState {
    pub config: Mutex<AppConfig>,
    pub edit_snapshot: Mutex<Option<AppConfig>>,
    pub active_drop_hover_group: Mutex<Option<String>>,
    pub http: reqwest::Client,
    pub weather_cache: WeatherCache,
    pub market_cache: MarketCache,
    pub allow_exit: AtomicBool,
    pub picking_color: AtomicBool,
}

impl AppState {
    pub fn new(initial_config: AppConfig, http: reqwest::Client) -> Self {
        Self {
            config: Mutex::new(initial_config),
            edit_snapshot: Mutex::new(None),
            active_drop_hover_group: Mutex::new(None),
            http,
            weather_cache: WeatherCache::default(),
            market_cache: MarketCache::default(),
            allow_exit: AtomicBool::new(false),
            picking_color: AtomicBool::new(false),
        }
    }
}

pub fn clean_shutdown(app: &AppHandle) {
    let state = app.state::<AppState>();
    state.allow_exit.store(true, Ordering::SeqCst);

    for (_label, win) in app.webview_windows() {
        window_manager::cleanup_window_subclass(&win);
        let _ = win.close();
    }
    let _ = app.remove_tray_by_id("main-tray");
    app.exit(0);

    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_millis(450));
        std::process::exit(0);
    });
}

pub fn emit_drop_hover_if_changed(app: &AppHandle, state: &AppState, target: Option<String>) {
    let changed = {
        let mut cur = state.active_drop_hover_group.lock().unwrap();
        if *cur != target {
            *cur = target.clone();
            true
        } else {
            false
        }
    };
    if changed {
        let _ = app.emit("group-drop-hover", target);
    }
}

pub fn find_group_at_phys_point(
    app: &AppHandle,
    state: &AppState,
    monitor_id: &str,
    view_id: &str,
    exclude_group_id: Option<&str>,
    phys_x: i32,
    phys_y: i32,
) -> Option<String> {
    let group_ids: Vec<String> = {
        let cfg = state.config.lock().unwrap();
        cfg.views
            .iter()
            .find(|v| v.id == view_id)
            .map(|v| v.groups.iter().map(|g| g.id.clone()).collect())
            .unwrap_or_default()
    };

    for gid in group_ids {
        if exclude_group_id == Some(gid.as_str()) {
            continue;
        }
        let glabel = window_manager::group_window_label(monitor_id, view_id, &gid);
        if let Some(gwin) = app.get_webview_window(&glabel) {
            if let (Ok(gpos), Ok(gsize)) = (gwin.outer_position(), gwin.outer_size()) {
                if phys_x >= gpos.x
                    && phys_x <= gpos.x + gsize.width as i32
                    && phys_y >= gpos.y
                    && phys_y <= gpos.y + gsize.height as i32
                {
                    return Some(gid);
                }
            }
        }
    }
    None
}
