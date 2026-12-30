use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub version: u32,
    pub general: GeneralConfig,
    pub style: StyleConfig,
    pub displays: HashMap<String, DisplayConfig>,
    pub views: Vec<ViewConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneralConfig {
    pub language: String,
    pub autostart: bool,
    pub default_view_id: String,
    /// "desktop" | "normal" | "always_on_top"
    pub pin_mode: String,
    pub edit_mode: bool,
    pub widgets_visible: bool,
    pub reduce_effects: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StyleConfig {
    /// "terminal" | "default" | "midnight" | "glass" | "custom"
    pub preset: String,
    pub accent_color: String,
    pub ui_scale: u32,
    pub font_family: String,
    pub font_size_percent: u32,
    pub card_bg_color: String,
    pub card_bg_opacity: u32,
    pub header_bg_color: String,
    pub header_bg_opacity: u32,
    pub header_text_color: String,
    /// "none" | "solid" | "dashed"
    pub border_style: String,
    pub border_width: u32,
    pub border_color: String,
    pub border_opacity: u32,
    pub border_radius: u32,
    pub widget_gap: u32,
    pub positive_color: String,
    pub negative_color: String,
    pub text_color: String,
    pub muted_text_color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub custom_snapshot: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayConfig {
    pub enabled: bool,
    pub view_id: String,
    pub widget_scale: u32,
    pub show_view_bar: bool,
    /// "bottom-left" | "bottom-right" | "top-left" | "top-right"
    pub view_bar_position: String,
    /// "M" | "L" | "XL"
    pub view_bar_size: String,
    pub view_bar_show_labels: bool,
}

impl Default for DisplayConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            view_id: "home".to_string(),
            widget_scale: 100,
            show_view_bar: false,
            view_bar_position: "bottom-left".to_string(),
            view_bar_size: "M".to_string(),
            view_bar_show_labels: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StandaloneWidget {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<f64>,
    pub widget: WidgetConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewConfig {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub groups: Vec<GroupConfig>,
    #[serde(default)]
    pub standalone_widgets: Vec<StandaloneWidget>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GroupConfig {
    pub id: String,
    pub title: String,
    pub icon: String,
    /// "top" | "bottom" | "hidden"
    pub header_position: String,
    pub transparent_bg: bool,
    /// "hidden" | "visible"
    pub border_mode: String,
    /// "theme" | "none"
    pub fill_mode: String,
    pub collapsed: bool,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<f64>,
    pub columns: u32,
    pub widgets: Vec<WidgetConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetConfig {
    pub id: String,
    /// "clock" | "weather" | "market"
    pub kind: String,
    pub name: String,
    pub col_span: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub width: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<f64>,
    #[serde(default)]
    pub style_override: WidgetStyleOverride,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clock: Option<ClockSettings>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub weather: Option<WeatherSettings>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub market: Option<MarketSettings>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetStyleOverride {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub show_header: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub header_bg_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub header_text_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub card_bg_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub card_bg_opacity: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub border_style: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub border_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub border_radius: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub font_family: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub font_size_percent: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub positive_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub negative_color: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub min_height: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClockSettings {
    pub show_seconds: bool,
    pub use_24h: bool,
    pub show_date: bool,
    pub date_locale: String,
    pub timezone: String,
    pub header_title: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeatherSettings {
    pub header_title: String,
    pub city_name: String,
    pub region_label: String,
    pub latitude: f64,
    pub longitude: f64,
    /// "C" | "F"
    pub unit: String,
    /// "kmh" | "mph" | "ms"
    pub wind_unit: String,
    pub refresh_seconds: u32,
    pub show_details: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketItem {
    pub symbol: String,
    pub label: String,
    pub currency_label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub coingecko_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub decimals: Option<u32>,
}

fn default_display_mode() -> String {
    "auto".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketSettings {
    pub symbol: String,
    pub display_title: String,
    /// "crypto" | "forex" | "metal" | "stock"
    pub asset_type: String,
    /// "auto" | "yahoo" | "coingecko" | "binance"
    pub provider: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub coingecko_id: Option<String>,
    pub currency_label: String,
    /// "1d" | "5d" | "1mo" | "3mo"
    pub range: String,
    pub decimals: u32,
    pub refresh_seconds: u32,
    pub show_chart: bool,
    pub show_market_status: bool,
    /// Optional list of tickers rendered inside one widget (empty => single `symbol`)
    #[serde(default)]
    pub items: Vec<MarketItem>,
    /// "auto" | "list" | "cards"
    #[serde(default = "default_display_mode")]
    pub display_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub id: String,
    pub index: usize,
    pub name: String,
    pub label: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub work_x: i32,
    pub work_y: i32,
    pub work_width: u32,
    pub work_height: u32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

impl Default for AppConfig {
    fn default() -> Self {
        let mut displays = HashMap::new();
        displays.insert(
            "monitor-0".to_string(),
            DisplayConfig {
                enabled: true,
                view_id: "home".to_string(),
                widget_scale: 100,
                show_view_bar: false,
                view_bar_position: "bottom-left".to_string(),
                view_bar_size: "M".to_string(),
                view_bar_show_labels: true,
            },
        );

        Self {
            version: 5,
            general: GeneralConfig {
                language: "pl".to_string(),
                autostart: false,
                default_view_id: "home".to_string(),
                pin_mode: "desktop".to_string(),
                edit_mode: false,
                widgets_visible: true,
                reduce_effects: false,
            },
            style: StyleConfig {
                preset: "custom".to_string(),
                accent_color: "#22c55e".to_string(),
                ui_scale: 100,
                font_family: "JetBrains Mono".to_string(),
                font_size_percent: 110,
                card_bg_color: "#181818".to_string(),
                card_bg_opacity: 97,
                header_bg_color: "#0c890c".to_string(),
                header_bg_opacity: 97,
                header_text_color: "#f4f4f5".to_string(),
                border_style: "none".to_string(),
                border_width: 1,
                border_color: "#22c55e".to_string(),
                border_opacity: 45,
                border_radius: 0,
                widget_gap: 8,
                positive_color: "#16c656".to_string(),
                negative_color: "#ef4444".to_string(),
                text_color: "#ececec".to_string(),
                muted_text_color: "#8e939a".to_string(),
                custom_snapshot: None,
            },
            displays,
            views: vec![ViewConfig {
                id: "home".to_string(),
                name: "Home".to_string(),
                icon: "home".to_string(),
                groups: vec![
                    GroupConfig {
                        id: "group-main".to_string(),
                        title: "Group".to_string(),
                        icon: "folder".to_string(),
                        header_position: "top".to_string(),
                        transparent_bg: true,
                        border_mode: "hidden".to_string(),
                        fill_mode: "theme".to_string(),
                        collapsed: false,
                        x: 36.0,
                        y: 36.0,
                        width: 736.0,
                        height: None,
                        columns: 2,
                        widgets: vec![
                            WidgetConfig {
                                id: "w-clock".to_string(),
                                kind: "clock".to_string(),
                                name: "Zegar".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride {
                                    show_header: Some(false),
                                    ..Default::default()
                                },
                                clock: Some(ClockSettings {
                                    show_seconds: true,
                                    use_24h: true,
                                    show_date: true,
                                    date_locale: "en-US".to_string(),
                                    timezone: "local".to_string(),
                                    header_title: "ZEGAR".to_string(),
                                }),
                                weather: None,
                                market: None,
                            },
                            WidgetConfig {
                                id: "w-weather".to_string(),
                                kind: "weather".to_string(),
                                name: "Pogoda".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: Some(WeatherSettings {
                                    header_title: "POGODA".to_string(),
                                    city_name: "Olsztyn".to_string(),
                                    region_label: "Olsztyn, Warmia-Masuria".to_string(),
                                    latitude: 53.7784,
                                    longitude: 20.4801,
                                    unit: "C".to_string(),
                                    wind_unit: "kmh".to_string(),
                                    refresh_seconds: 600,
                                    show_details: true,
                                }),
                                market: None,
                            },
                            WidgetConfig {
                                id: "w-btc".to_string(),
                                kind: "market".to_string(),
                                name: "Bitcoin".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "BTC-USD".to_string(),
                                    display_title: "BITCOIN (BTC)".to_string(),
                                    asset_type: "crypto".to_string(),
                                    provider: "auto".to_string(),
                                    coingecko_id: Some("bitcoin".to_string()),
                                    currency_label: "USD".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 60,
                                    show_chart: true,
                                    show_market_status: false,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                            WidgetConfig {
                                id: "w-eth".to_string(),
                                kind: "market".to_string(),
                                name: "Ethereum".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "ETH-USD".to_string(),
                                    display_title: "ETHEREUM (ETH)".to_string(),
                                    asset_type: "crypto".to_string(),
                                    provider: "auto".to_string(),
                                    coingecko_id: Some("ethereum".to_string()),
                                    currency_label: "USD".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 60,
                                    show_chart: true,
                                    show_market_status: false,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                            WidgetConfig {
                                id: "w-usdpln".to_string(),
                                kind: "market".to_string(),
                                name: "Dolar".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "USDPLN=X".to_string(),
                                    display_title: "USD/PLN".to_string(),
                                    asset_type: "forex".to_string(),
                                    provider: "yahoo".to_string(),
                                    coingecko_id: None,
                                    currency_label: "PLN".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 120,
                                    show_chart: true,
                                    show_market_status: true,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                            WidgetConfig {
                                id: "w-eurpln".to_string(),
                                kind: "market".to_string(),
                                name: "Euro".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "EURPLN=X".to_string(),
                                    display_title: "EUR/PLN".to_string(),
                                    asset_type: "forex".to_string(),
                                    provider: "yahoo".to_string(),
                                    coingecko_id: None,
                                    currency_label: "PLN".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 120,
                                    show_chart: true,
                                    show_market_status: true,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                            WidgetConfig {
                                id: "w-gold".to_string(),
                                kind: "market".to_string(),
                                name: "Gold".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "XAUT-USD".to_string(),
                                    display_title: "TETHER GOLD (XAUT)".to_string(),
                                    asset_type: "metal".to_string(),
                                    provider: "auto".to_string(),
                                    coingecko_id: Some("tether-gold".to_string()),
                                    currency_label: "USD".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 120,
                                    show_chart: true,
                                    show_market_status: false,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                            WidgetConfig {
                                id: "w-silver".to_string(),
                                kind: "market".to_string(),
                                name: "Silver".to_string(),
                                col_span: 1,
                                width: None,
                                height: None,
                                style_override: WidgetStyleOverride::default(),
                                clock: None,
                                weather: None,
                                market: Some(MarketSettings {
                                    symbol: "XAGM-USD".to_string(),
                                    display_title: "MATRIXDOCK SILVER (XAGM)".to_string(),
                                    asset_type: "metal".to_string(),
                                    provider: "auto".to_string(),
                                    coingecko_id: Some("matrixdock-silver".to_string()),
                                    currency_label: "USD".to_string(),
                                    range: "1d".to_string(),
                                    decimals: 2,
                                    refresh_seconds: 120,
                                    show_chart: true,
                                    show_market_status: false,
                                    items: vec![],
                                    display_mode: "auto".to_string(),
                                }),
                            },
                        ],
                    },
                    GroupConfig {
                        id: "group-stocks".to_string(),
                        title: "Akcje".to_string(),
                        icon: "trending-up".to_string(),
                        header_position: "top".to_string(),
                        transparent_bg: true,
                        border_mode: "hidden".to_string(),
                        fill_mode: "theme".to_string(),
                        collapsed: false,
                        x: 792.0,
                        y: 36.0,
                        width: 736.0,
                        height: None,
                        columns: 2,
                        widgets: default_stock_widgets(),
                    },
                ],
                standalone_widgets: vec![],
            }],
        }
    }
}

fn make_stock_widget(id: &str, name: &str, symbol: &str, display_title: &str) -> WidgetConfig {
    WidgetConfig {
        id: id.to_string(),
        kind: "market".to_string(),
        name: name.to_string(),
        col_span: 1,
        width: None,
        height: None,
        style_override: WidgetStyleOverride::default(),
        clock: None,
        weather: None,
        market: Some(MarketSettings {
            symbol: symbol.to_string(),
            display_title: display_title.to_string(),
            asset_type: "stock".to_string(),
            provider: "yahoo".to_string(),
            coingecko_id: None,
            currency_label: "USD".to_string(),
            range: "1d".to_string(),
            decimals: 2,
            refresh_seconds: 120,
            show_chart: true,
            show_market_status: true,
            items: vec![],
            display_mode: "auto".to_string(),
        }),
    }
}

pub fn default_stock_widgets() -> Vec<WidgetConfig> {
    vec![
        make_stock_widget("w-nvda", "NVIDIA", "NVDA", "NVIDIA (NVDA)"),
        make_stock_widget("w-ant", "Anthropic", "ANT", "ANTHROPIC (ANT)"),
        make_stock_widget("w-intc", "Intel", "INTC", "INTEL (INTC)"),
        make_stock_widget("w-amd", "AMD", "AMD", "AMD (AMD)"),
        make_stock_widget("w-tsla", "Tesla", "TSLA", "TESLA (TSLA)"),
        make_stock_widget("w-spcx", "SpaceX", "SPCX", "SPACEX (SPCX)"),
    ]
}

pub fn config_file_path() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("custom-themia").join("config.json")
}

pub fn migrate_config(cfg: &mut AppConfig) -> bool {
    let mut changed = false;
    if cfg.version < 4 {
        for view in &mut cfg.views {
            for grp in &mut view.groups {
                if grp.id == "group-stocks" {
                    let has_old_placeholder = grp
                        .widgets
                        .iter()
                        .any(|w| w.id == "w-stocks" || w.id == "w-cdr");
                    if has_old_placeholder || grp.widgets.is_empty() {
                        grp.width = 680.0;
                        grp.columns = 2;
                        grp.widgets = default_stock_widgets();
                    }
                }
            }
        }
        cfg.version = 4;
        changed = true;
    }
    if cfg.version < 5 {
        for view in &mut cfg.views {
            for grp in &mut view.groups {
                if grp.columns == 2 && (660.0..=700.0).contains(&grp.width) {
                    grp.width = 736.0;
                    if grp.id == "group-stocks" && (720.0..=760.0).contains(&grp.x) {
                        grp.x = 792.0;
                    }
                } else if grp.columns == 1 && (330.0..=350.0).contains(&grp.width) {
                    grp.width = 368.0;
                }
            }
            for sw in &mut view.standalone_widgets {
                if (330.0..=340.0).contains(&sw.width) {
                    sw.width = 360.0;
                }
            }
        }
        cfg.version = 5;
        changed = true;
    }
    changed
}

pub fn load_config() -> AppConfig {
    let path = config_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(mut cfg) = serde_json::from_str::<AppConfig>(&content) {
            if migrate_config(&mut cfg) {
                let _ = save_config(&cfg);
            }
            return cfg;
        }
    }
    let default_cfg = AppConfig::default();
    let _ = save_config(&default_cfg);
    default_cfg
}

pub fn save_config(cfg: &AppConfig) -> Result<(), String> {
    let path = config_file_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating config dir: {e}"))?;
    }
    let json =
        serde_json::to_string_pretty(cfg).map_err(|e| format!("Failed serializing config: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed writing config: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_config_uses_v5_and_expected_groups() {
        let cfg = AppConfig::default();
        assert_eq!(cfg.version, 5);
        assert_eq!(cfg.views.len(), 1);
        let home = &cfg.views[0];
        assert_eq!(home.groups.len(), 2);
        assert_eq!(home.groups[0].width, 736.0);
        assert_eq!(home.groups[0].widgets.len(), 8);
        assert_eq!(home.groups[1].id, "group-stocks");
        assert_eq!(home.groups[1].width, 736.0);
        assert_eq!(home.groups[1].widgets.len(), 6);
    }

    #[test]
    fn migrate_v4_upgrades_default_group_and_standalone_widths() {
        let mut cfg = AppConfig {
            version: 4,
            ..Default::default()
        };
        cfg.views[0].groups[0].width = 680.0;
        cfg.views[0].groups[1].width = 680.0;
        cfg.views[0].groups[1].x = 736.0;
        cfg.views[0].standalone_widgets.push(StandaloneWidget {
            x: 100.0,
            y: 100.0,
            width: 333.0,
            height: None,
            widget: default_stock_widgets().remove(0),
        });

        let migrated = migrate_config(&mut cfg);
        assert!(migrated);
        assert_eq!(cfg.version, 5);
        assert_eq!(cfg.views[0].groups[0].width, 736.0);
        assert_eq!(cfg.views[0].groups[1].width, 736.0);
        assert_eq!(cfg.views[0].groups[1].x, 792.0);
        assert_eq!(cfg.views[0].standalone_widgets[0].width, 360.0);
    }

    #[test]
    fn migrate_v5_is_idempotent() {
        let mut cfg = AppConfig::default();
        assert!(!migrate_config(&mut cfg));
    }
}
