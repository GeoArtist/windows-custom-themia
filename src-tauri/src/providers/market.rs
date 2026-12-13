use chrono::{Local, TimeZone};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChartPoint {
    pub timestamp: i64,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketQuote {
    pub symbol: String,
    pub price: f64,
    pub previous_close: f64,
    pub change_percent: f64,
    pub currency: String,
    /// "OPEN" | "CLOSED" | "PRE" | "POST" | "24/7"
    pub market_state: String,
    pub points: Vec<ChartPoint>,
    pub min_index: usize,
    pub max_index: usize,
    pub first_time_label: String,
    pub last_time_label: String,
    pub provider_used: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SymbolSearchResult {
    pub symbol: String,
    pub short_name: String,
    pub exchange: String,
    pub quote_type: String,
}

pub struct MarketCache {
    entries: Mutex<HashMap<String, (Instant, MarketQuote)>>,
}

impl Default for MarketCache {
    fn default() -> Self {
        Self {
            entries: Mutex::new(HashMap::new()),
        }
    }
}

fn format_point_time(ts: i64, range: &str) -> String {
    match Local.timestamp_opt(ts, 0).single() {
        Some(dt) => {
            if range == "1d" {
                dt.format("%H:%M").to_string()
            } else {
                dt.format("%d.%m").to_string()
            }
        }
        None => String::new(),
    }
}

#[allow(clippy::too_many_arguments)]
fn build_quote(
    symbol: &str,
    price: f64,
    previous_close: f64,
    currency: String,
    market_state: String,
    points: Vec<ChartPoint>,
    range: &str,
    provider_used: &str,
) -> MarketQuote {
    let change_percent = if previous_close > 0.0 {
        ((price - previous_close) / previous_close) * 100.0
    } else if let (Some(first), Some(last)) = (points.first(), points.last()) {
        if first.value > 0.0 {
            ((last.value - first.value) / first.value) * 100.0
        } else {
            0.0
        }
    } else {
        0.0
    };

    let mut min_idx = 0usize;
    let mut max_idx = 0usize;
    for (i, pt) in points.iter().enumerate() {
        if pt.value < points[min_idx].value {
            min_idx = i;
        }
        if pt.value > points[max_idx].value {
            max_idx = i;
        }
    }

    let first_time_label = points
        .first()
        .map(|p| format_point_time(p.timestamp, range))
        .unwrap_or_default();
    let last_time_label = points
        .last()
        .map(|p| format_point_time(p.timestamp, range))
        .unwrap_or_default();

    MarketQuote {
        symbol: symbol.to_string(),
        price,
        previous_close,
        change_percent,
        currency,
        market_state,
        points,
        min_index: min_idx,
        max_index: max_idx,
        first_time_label,
        last_time_label,
        provider_used: provider_used.to_string(),
        updated_at: chrono::Utc::now().timestamp(),
    }
}

// ---------------- Yahoo Finance ----------------

#[derive(Deserialize)]
struct YahooChartResp {
    chart: YahooChartBody,
}

#[derive(Deserialize)]
struct YahooChartBody {
    result: Option<Vec<YahooChartResult>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct YahooChartResult {
    meta: YahooMeta,
    timestamp: Option<Vec<i64>>,
    indicators: YahooIndicators,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct YahooMeta {
    currency: Option<String>,
    regular_market_price: Option<f64>,
    chart_previous_close: Option<f64>,
    previous_close: Option<f64>,
    instrument_type: Option<String>,
    current_trading_period: Option<YahooTradingPeriods>,
}

#[derive(Deserialize)]
struct YahooTradingPeriods {
    regular: Option<YahooPeriod>,
    pre: Option<YahooPeriod>,
    post: Option<YahooPeriod>,
}

#[derive(Deserialize)]
struct YahooPeriod {
    start: i64,
    end: i64,
}

#[derive(Deserialize)]
struct YahooIndicators {
    quote: Vec<YahooQuoteSeries>,
}

#[derive(Deserialize)]
struct YahooQuoteSeries {
    close: Option<Vec<Option<f64>>>,
}

async fn fetch_yahoo(
    client: &reqwest::Client,
    symbol: &str,
    range: &str,
    asset_type: &str,
) -> Result<MarketQuote, String> {
    let (y_range, interval) = match range {
        "5d" => ("5d", "15m"),
        "1mo" => ("1mo", "1h"),
        "3mo" => ("3mo", "1d"),
        _ => ("1d", "5m"),
    };

    let url = format!(
        "https://query1.finance.yahoo.com/v8/finance/chart/{}?range={}&interval={}&includePrePost=false",
        symbol, y_range, interval
    );

    let resp = client
        .get(&url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("Yahoo Finance error: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Yahoo HTTP {} for {symbol}", resp.status()));
    }

    let parsed: YahooChartResp = resp
        .json()
        .await
        .map_err(|e| format!("Yahoo JSON error: {e}"))?;

    let result = parsed
        .chart
        .result
        .and_then(|mut v| {
            if v.is_empty() {
                None
            } else {
                Some(v.remove(0))
            }
        })
        .ok_or_else(|| format!("Brak danych Yahoo dla {symbol}"))?;

    let timestamps = result.timestamp.unwrap_or_default();
    let closes = result
        .indicators
        .quote
        .first()
        .and_then(|q| q.close.as_ref())
        .cloned()
        .unwrap_or_default();

    let mut points: Vec<ChartPoint> = timestamps
        .into_iter()
        .zip(closes)
        .filter_map(|(ts, val)| {
            val.map(|v| ChartPoint {
                timestamp: ts,
                value: v,
            })
        })
        .collect();

    // Downsample gently if very dense so SVG remains super crisp
    if points.len() > 140 {
        let step = (points.len() as f64 / 120.0).ceil() as usize;
        let last = points.last().cloned();
        let mut sampled: Vec<ChartPoint> = points.into_iter().step_by(step.max(1)).collect();
        if let Some(l) = last {
            if sampled.last().map(|p| p.timestamp) != Some(l.timestamp) {
                sampled.push(l);
            }
        }
        points = sampled;
    }

    let price = result
        .meta
        .regular_market_price
        .or_else(|| points.last().map(|p| p.value))
        .ok_or_else(|| format!("Brak ceny dla {symbol}"))?;

    let prev_close = result
        .meta
        .chart_previous_close
        .or(result.meta.previous_close)
        .or_else(|| points.first().map(|p| p.value))
        .unwrap_or(price);

    let currency = result.meta.currency.unwrap_or_else(|| "USD".to_string());

    let now = chrono::Utc::now().timestamp();
    let is_crypto = asset_type == "crypto"
        || result
            .meta
            .instrument_type
            .as_deref()
            .map(|t| t.eq_ignore_ascii_case("CRYPTOCURRENCY"))
            .unwrap_or(false);

    let market_state = if is_crypto {
        "24/7".to_string()
    } else if let Some(tp) = result.meta.current_trading_period {
        if let Some(reg) = tp.regular {
            if now >= reg.start && now <= reg.end {
                "OPEN".to_string()
            } else if tp
                .pre
                .map(|p| now >= p.start && now <= p.end)
                .unwrap_or(false)
            {
                "PRE".to_string()
            } else if tp
                .post
                .map(|p| now >= p.start && now <= p.end)
                .unwrap_or(false)
            {
                "POST".to_string()
            } else {
                "CLOSED".to_string()
            }
        } else {
            "CLOSED".to_string()
        }
    } else {
        "OPEN".to_string()
    };

    Ok(build_quote(
        symbol,
        price,
        prev_close,
        currency,
        market_state,
        points,
        range,
        "yahoo",
    ))
}

// ---------------- CoinGecko (ideal for XAUT, XAGM & crypto fallback) ----------------

#[derive(Deserialize)]
struct CoinGeckoChartResp {
    prices: Vec<[f64; 2]>,
}

async fn fetch_coingecko(
    client: &reqwest::Client,
    symbol: &str,
    coin_id: &str,
    range: &str,
) -> Result<MarketQuote, String> {
    let days = match range {
        "5d" => "7",
        "1mo" => "30",
        "3mo" => "90",
        _ => "1",
    };

    let url = format!(
        "https://api.coingecko.com/api/v3/coins/{}/market_chart?vs_currency=usd&days={}",
        coin_id, days
    );

    let resp = client
        .get(&url)
        .timeout(Duration::from_secs(5))
        .header("User-Agent", "custom-themia/0.1")
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("CoinGecko error: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("CoinGecko HTTP {} for {coin_id}", resp.status()));
    }

    let parsed: CoinGeckoChartResp = resp
        .json()
        .await
        .map_err(|e| format!("CoinGecko JSON error: {e}"))?;

    let mut points: Vec<ChartPoint> = parsed
        .prices
        .into_iter()
        .map(|[ms, val]| ChartPoint {
            timestamp: (ms / 1000.0) as i64,
            value: val,
        })
        .collect();

    if points.is_empty() {
        return Err(format!("Brak danych CoinGecko dla {coin_id}"));
    }

    if points.len() > 140 {
        let step = (points.len() as f64 / 120.0).ceil() as usize;
        let last = points.last().cloned();
        let mut sampled: Vec<ChartPoint> = points.into_iter().step_by(step.max(1)).collect();
        if let Some(l) = last {
            if sampled.last().map(|p| p.timestamp) != Some(l.timestamp) {
                sampled.push(l);
            }
        }
        points = sampled;
    }

    let price = points.last().map(|p| p.value).unwrap_or(0.0);
    let prev_close = points.first().map(|p| p.value).unwrap_or(price);

    Ok(build_quote(
        symbol,
        price,
        prev_close,
        "USD".to_string(),
        "24/7".to_string(),
        points,
        range,
        "coingecko",
    ))
}

// ---------------- Binance Public Klines (fast crypto fallback) ----------------

async fn fetch_binance(
    client: &reqwest::Client,
    symbol: &str,
    range: &str,
) -> Result<MarketQuote, String> {
    let base = symbol.split('-').next().unwrap_or(symbol).to_uppercase();
    let pair = if base.ends_with("USDT") {
        base
    } else {
        format!("{base}USDT")
    };

    let (interval, limit) = match range {
        "5d" => ("1h", 120),
        "1mo" => ("4h", 180),
        "3mo" => ("1d", 90),
        _ => ("15m", 96),
    };

    let url = format!(
        "https://api.binance.com/api/v3/klines?symbol={}&interval={}&limit={}",
        pair, interval, limit
    );

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Binance error: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Binance HTTP {} for {pair}", resp.status()));
    }

    let rows: Vec<Vec<serde_json::Value>> = resp
        .json()
        .await
        .map_err(|e| format!("Binance JSON error: {e}"))?;

    let points: Vec<ChartPoint> = rows
        .into_iter()
        .filter_map(|row| {
            let open_time = row.first()?.as_i64()? / 1000;
            let close_str = row.get(4)?.as_str()?;
            let close_val = close_str.parse::<f64>().ok()?;
            Some(ChartPoint {
                timestamp: open_time,
                value: close_val,
            })
        })
        .collect();

    if points.is_empty() {
        return Err(format!("Brak danych Binance dla {pair}"));
    }

    let price = points.last().map(|p| p.value).unwrap_or(0.0);
    let prev_close = points.first().map(|p| p.value).unwrap_or(price);

    Ok(build_quote(
        symbol,
        price,
        prev_close,
        "USD".to_string(),
        "24/7".to_string(),
        points,
        range,
        "binance",
    ))
}

#[allow(clippy::too_many_arguments)]
pub async fn fetch_market_quote(
    client: &reqwest::Client,
    cache: &MarketCache,
    symbol: &str,
    asset_type: &str,
    provider: &str,
    coingecko_id: Option<&str>,
    range: &str,
    force: bool,
) -> Result<MarketQuote, String> {
    let cache_key = format!(
        "{}:{}:{}:{}",
        symbol.to_uppercase(),
        provider,
        coingecko_id.unwrap_or(""),
        range
    );

    if !force {
        if let Ok(guard) = cache.entries.lock() {
            if let Some((ts, data)) = guard.get(&cache_key) {
                if ts.elapsed() < Duration::from_secs(30) {
                    return Ok(data.clone());
                }
            }
        }
    }

    let result = match provider {
        "coingecko" => {
            let cid = coingecko_id.unwrap_or("bitcoin");
            fetch_coingecko(client, symbol, cid, range).await
        }
        "binance" => fetch_binance(client, symbol, range).await,
        "yahoo" => fetch_yahoo(client, symbol, range, asset_type).await,
        _ => {
            // Smart auto-routing:
            // For tokenized metals like XAGM where Yahoo may not have the ticker, try CoinGecko first if ID is matrixdock-silver
            let upper = symbol.to_uppercase();
            if upper.starts_with("XAGM") {
                if let Some(cid) = coingecko_id {
                    match fetch_coingecko(client, symbol, cid, range).await {
                        Ok(q) => Ok(q),
                        Err(_) => fetch_yahoo(client, "SI=F", range, "metal")
                            .await
                            .map(|mut q| {
                                q.symbol = symbol.to_string();
                                q
                            }),
                    }
                } else {
                    fetch_yahoo(client, "SI=F", range, "metal").await
                }
            } else {
                // Try Yahoo Finance first; fallback to Binance for crypto, then CoinGecko
                match fetch_yahoo(client, symbol, range, asset_type).await {
                    Ok(q) => Ok(q),
                    Err(y_err) => {
                        if asset_type == "crypto" {
                            if let Ok(q) = fetch_binance(client, symbol, range).await {
                                Ok(q)
                            } else if let Some(cid) = coingecko_id {
                                fetch_coingecko(client, symbol, cid, range).await
                            } else {
                                Err(y_err)
                            }
                        } else if let Some(cid) = coingecko_id {
                            match fetch_coingecko(client, symbol, cid, range).await {
                                Ok(q) => Ok(q),
                                Err(_) if upper.starts_with("XAUT") => {
                                    fetch_yahoo(client, "GC=F", range, "metal").await.map(
                                        |mut q| {
                                            q.symbol = symbol.to_string();
                                            q
                                        },
                                    )
                                }
                                Err(e) => Err(e),
                            }
                        } else {
                            Err(y_err)
                        }
                    }
                }
            }
        }
    };

    if let Ok(ref quote) = result {
        if let Ok(mut guard) = cache.entries.lock() {
            guard.insert(cache_key, (Instant::now(), quote.clone()));
        }
    }

    result
}

// ---------------- Yahoo Symbol Search ----------------

#[derive(Deserialize)]
struct YahooSearchResp {
    quotes: Option<Vec<YahooSearchQuote>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct YahooSearchQuote {
    symbol: Option<String>,
    shortname: Option<String>,
    longname: Option<String>,
    exch_disp: Option<String>,
    exchange: Option<String>,
    quote_type: Option<String>,
}

pub async fn search_symbols(
    client: &reqwest::Client,
    query: &str,
) -> Result<Vec<SymbolSearchResult>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(vec![]);
    }

    let resp = client
        .get("https://query2.finance.yahoo.com/v1/finance/search")
        .query(&[("q", trimmed), ("quotesCount", "10"), ("newsCount", "0")])
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        )
        .send()
        .await
        .map_err(|e| format!("Błąd wyszukiwania symboli: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Yahoo Search HTTP {}", resp.status()));
    }

    let parsed: YahooSearchResp = resp
        .json()
        .await
        .map_err(|e| format!("Błąd parsowania wyników symboli: {e}"))?;

    let items = parsed
        .quotes
        .unwrap_or_default()
        .into_iter()
        .filter_map(|q| {
            let symbol = q.symbol?;
            let short_name = q.shortname.or(q.longname).unwrap_or_else(|| symbol.clone());
            let exchange = q.exch_disp.or(q.exchange).unwrap_or_default();
            let quote_type = q.quote_type.unwrap_or_else(|| "EQUITY".to_string());
            Some(SymbolSearchResult {
                symbol,
                short_name,
                exchange,
                quote_type,
            })
        })
        .collect();

    Ok(items)
}
