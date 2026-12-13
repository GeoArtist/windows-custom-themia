use crate::providers;
use crate::providers::market::{MarketQuote, SymbolSearchResult};
use crate::providers::weather::{CitySearchResult, WeatherData};
use crate::state::AppState;
use tauri::State;

#[tauri::command]
pub async fn fetch_weather(
    state: State<'_, AppState>,
    latitude: f64,
    longitude: f64,
    unit: String,
    wind_unit: String,
    force: Option<bool>,
) -> Result<WeatherData, String> {
    providers::weather::fetch_weather(
        &state.http,
        &state.weather_cache,
        latitude,
        longitude,
        &unit,
        &wind_unit,
        force.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn search_cities(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<CitySearchResult>, String> {
    providers::weather::search_cities(&state.http, &query).await
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn fetch_market_quote(
    state: State<'_, AppState>,
    symbol: String,
    asset_type: String,
    provider: String,
    coingecko_id: Option<String>,
    range: String,
    force: Option<bool>,
) -> Result<MarketQuote, String> {
    providers::market::fetch_market_quote(
        &state.http,
        &state.market_cache,
        &symbol,
        &asset_type,
        &provider,
        coingecko_id.as_deref(),
        &range,
        force.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn search_market_symbols(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<SymbolSearchResult>, String> {
    providers::market::search_symbols(&state.http, &query).await
}
