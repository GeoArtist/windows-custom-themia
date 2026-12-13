use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeatherData {
    pub temperature: f64,
    pub apparent_temperature: f64,
    pub humidity: i64,
    pub wind_speed: f64,
    pub weather_code: i32,
    pub condition_label: String,
    pub icon_key: String,
    pub is_day: bool,
    pub unit_symbol: String,
    pub wind_unit_label: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CitySearchResult {
    pub name: String,
    pub admin1: Option<String>,
    pub country: Option<String>,
    pub latitude: f64,
    pub longitude: f64,
    pub display_label: String,
}

pub struct WeatherCache {
    entries: Mutex<HashMap<String, (Instant, WeatherData)>>,
}

impl Default for WeatherCache {
    fn default() -> Self {
        Self {
            entries: Mutex::new(HashMap::new()),
        }
    }
}

#[derive(Deserialize)]
struct OpenMeteoForecastResp {
    current: OpenMeteoCurrent,
}

#[derive(Deserialize)]
struct OpenMeteoCurrent {
    temperature_2m: f64,
    relative_humidity_2m: f64,
    apparent_temperature: f64,
    weather_code: i32,
    wind_speed_10m: f64,
    is_day: i32,
}

#[derive(Deserialize)]
struct OpenMeteoGeoResp {
    results: Option<Vec<OpenMeteoGeoItem>>,
}

#[derive(Deserialize)]
struct OpenMeteoGeoItem {
    name: String,
    admin1: Option<String>,
    country: Option<String>,
    latitude: f64,
    longitude: f64,
}

fn map_wmo_code(code: i32, is_day: bool) -> (&'static str, &'static str) {
    match code {
        0 => (if is_day { "sun" } else { "moon" }, "Clear sky"),
        1 => (
            if is_day {
                "partly-cloudy"
            } else {
                "moon-cloud"
            },
            "Mainly clear",
        ),
        2 => (
            if is_day {
                "partly-cloudy"
            } else {
                "moon-cloud"
            },
            "Partly cloudy",
        ),
        3 => ("cloudy", "Overcast"),
        45 | 48 => ("fog", "Fog"),
        51 => ("drizzle", "Light drizzle"),
        53 => ("drizzle", "Moderate drizzle"),
        55 => ("drizzle", "Dense drizzle"),
        56 | 57 => ("drizzle", "Freezing drizzle"),
        61 => ("rain", "Slight rain"),
        63 => ("rain", "Moderate rain"),
        65 => ("rain", "Heavy rain"),
        66 | 67 => ("rain", "Freezing rain"),
        71 => ("snow", "Slight snow"),
        73 => ("snow", "Moderate snow"),
        75 => ("snow", "Heavy snow"),
        77 => ("snow", "Snow grains"),
        80..=82 => ("rain", "Rain showers"),
        85 | 86 => ("snow", "Snow showers"),
        95 => ("thunderstorm", "Thunderstorm"),
        96 | 99 => ("thunderstorm", "Thunderstorm with hail"),
        _ => ("cloudy", "Cloudy"),
    }
}

pub async fn fetch_weather(
    client: &reqwest::Client,
    cache: &WeatherCache,
    latitude: f64,
    longitude: f64,
    unit: &str,
    wind_unit: &str,
    force: bool,
) -> Result<WeatherData, String> {
    let key = format!("{latitude:.4}:{longitude:.4}:{unit}:{wind_unit}");
    if !force {
        if let Ok(guard) = cache.entries.lock() {
            if let Some((ts, data)) = guard.get(&key) {
                if ts.elapsed() < Duration::from_secs(90) {
                    return Ok(data.clone());
                }
            }
        }
    }

    let temp_param = if unit.eq_ignore_ascii_case("F") {
        "fahrenheit"
    } else {
        "celsius"
    };
    let (wind_param, wind_label) = match wind_unit {
        "mph" => ("mph", "mph"),
        "ms" => ("ms", "m/s"),
        _ => ("kmh", "km/h"),
    };

    let url = format!(
        "https://api.open-meteo.com/v1/forecast?latitude={latitude}&longitude={longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&temperature_unit={temp_param}&wind_speed_unit={wind_param}&timezone=auto"
    );

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Błąd połączenia z Open-Meteo: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Open-Meteo HTTP {}", resp.status()));
    }

    let parsed: OpenMeteoForecastResp = resp
        .json()
        .await
        .map_err(|e| format!("Błąd parsowania pogody: {e}"))?;

    let is_day = parsed.current.is_day == 1;
    let (icon_key, condition_label) = map_wmo_code(parsed.current.weather_code, is_day);

    let data = WeatherData {
        temperature: parsed.current.temperature_2m,
        apparent_temperature: parsed.current.apparent_temperature,
        humidity: parsed.current.relative_humidity_2m.round() as i64,
        wind_speed: parsed.current.wind_speed_10m,
        weather_code: parsed.current.weather_code,
        condition_label: condition_label.to_string(),
        icon_key: icon_key.to_string(),
        is_day,
        unit_symbol: if temp_param == "fahrenheit" {
            "°F"
        } else {
            "°C"
        }
        .to_string(),
        wind_unit_label: wind_label.to_string(),
        updated_at: chrono::Utc::now().timestamp(),
    };

    if let Ok(mut guard) = cache.entries.lock() {
        guard.insert(key, (Instant::now(), data.clone()));
    }

    Ok(data)
}

pub async fn search_cities(
    client: &reqwest::Client,
    query: &str,
) -> Result<Vec<CitySearchResult>, String> {
    let trimmed = query.trim();
    if trimmed.len() < 2 {
        return Ok(vec![]);
    }

    let resp = client
        .get("https://geocoding-api.open-meteo.com/v1/search")
        .query(&[
            ("name", trimmed),
            ("count", "8"),
            ("language", "en"),
            ("format", "json"),
        ])
        .send()
        .await
        .map_err(|e| format!("Błąd wyszukiwania miast: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Geocoding HTTP {}", resp.status()));
    }

    let parsed: OpenMeteoGeoResp = resp
        .json()
        .await
        .map_err(|e| format!("Błąd parsowania wyników miast: {e}"))?;

    let items = parsed
        .results
        .unwrap_or_default()
        .into_iter()
        .map(|item| {
            let mut parts = vec![item.name.clone()];
            if let Some(a) = &item.admin1 {
                if !a.is_empty() && a != &item.name {
                    parts.push(a.clone());
                }
            }
            if let Some(c) = &item.country {
                if !c.is_empty() && parts.len() < 3 {
                    parts.push(c.clone());
                }
            }
            let display_label = parts.join(", ");
            CitySearchResult {
                name: item.name,
                admin1: item.admin1,
                country: item.country,
                latitude: item.latitude,
                longitude: item.longitude,
                display_label,
            }
        })
        .collect();

    Ok(items)
}
