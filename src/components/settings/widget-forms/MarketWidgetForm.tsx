import React, { useState } from "react";
import { Search } from "lucide-react";
import { tauriBackend } from "../../../services/backend";
import { MarketSettings, SymbolSearchResult } from "../../../types/config";
import { parseUserTickerInput } from "../../../utils/marketHelpers";
import { SettingRow, Stepper, Toggle } from "../Controls";

interface MarketWidgetFormProps {
  market: MarketSettings;
  onPatchMarket: (patch: Partial<MarketSettings>, nextWidgetName?: string) => void;
}

export const MarketWidgetForm: React.FC<MarketWidgetFormProps> = ({ market, onPatchMarket }) => {
  const [symbolQuery, setSymbolQuery] = useState("");
  const [symbolResults, setSymbolResults] = useState<SymbolSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async () => {
    if (symbolQuery.trim().length < 1) return;
    setSearching(true);
    try {
      const res = await tauriBackend.invoke<SymbolSearchResult[]>("search_market_symbols", {
        query: symbolQuery.trim(),
      });
      setSymbolResults(res);
    } catch {
      setSymbolResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleApplyTypedTicker = () => {
    const parsed = parseUserTickerInput(symbolQuery, market.assetType);
    if (!parsed) return;
    onPatchMarket(
      {
        symbol: parsed.symbol,
        displayTitle: parsed.label.includes("(")
          ? parsed.label.toUpperCase()
          : `${parsed.label.toUpperCase()} (${parsed.symbol})`,
        currencyLabel: parsed.currencyLabel,
        provider: parsed.provider,
        coingeckoId: parsed.coingeckoId,
        decimals: parsed.decimals,
        items: [],
      },
      parsed.label.slice(0, 24),
    );
    setSymbolQuery("");
    setSymbolResults([]);
  };

  return (
    <>
      <div className="st-group-heading">PARAMETRY RYNKOWE (AKCJE / KRYPTO / WALUTY / METALE)</div>

      <div className="st-search-box">
        <input
          className="st-input"
          placeholder="Wpisz ticker lub nazwę (np. NVDA, Anthropic, SpaceX, SOL, GBP/PLN, CDR.WA)..."
          value={symbolQuery}
          onChange={(e) => setSymbolQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleApplyTypedTicker()}
        />
        <button type="button" className="st-btn st-btn--primary" onClick={handleApplyTypedTicker}>
          Ustaw
        </button>
        <button type="button" className="st-btn" onClick={handleSearch} disabled={searching}>
          <Search size={13} /> {searching ? "..." : "Szukaj"}
        </button>
      </div>

      {symbolResults.length > 0 && (
        <div className="st-search-results">
          {symbolResults.map((s) => (
            <button
              key={s.symbol}
              type="button"
              className="st-search-results__item"
              onClick={() => {
                const qt = s.quoteType.toUpperCase();
                const assetType: MarketSettings["assetType"] =
                  qt === "CRYPTOCURRENCY"
                    ? "crypto"
                    : qt === "CURRENCY"
                      ? "forex"
                      : qt === "FUTURE"
                        ? "metal"
                        : "stock";
                const cur = s.symbol.endsWith(".WA") || s.symbol.includes("PLN") ? "PLN" : "USD";
                onPatchMarket(
                  {
                    symbol: s.symbol,
                    displayTitle: `${s.shortName.toUpperCase()} (${s.symbol})`,
                    assetType,
                    provider: assetType === "crypto" ? "auto" : "yahoo",
                    currencyLabel: cur,
                    showMarketStatus: assetType === "stock" || assetType === "forex",
                    items: [],
                  },
                  s.shortName.slice(0, 22),
                );
                setSymbolResults([]);
                setSymbolQuery("");
              }}
            >
              <strong>
                {s.symbol} — {s.shortName}
              </strong>
              <span>
                {s.exchange} · {s.quoteType}
              </span>
            </button>
          ))}
        </div>
      )}

      <SettingRow
        title="Symbol (Ticker)"
        description="Np. NVDA, ANT, INTC, AMD, TSLA, SPCX, BTC-USD, USDPLN=X"
      >
        <input
          className="st-input"
          value={market.symbol}
          onChange={(e) => onPatchMarket({ symbol: e.target.value.trim(), items: [] })}
        />
      </SettingRow>

      <SettingRow title="Tytuł na pasku" description="Wyświetlany w nagłówku karty">
        <input
          className="st-input"
          value={market.displayTitle}
          onChange={(e) => onPatchMarket({ displayTitle: e.target.value })}
        />
      </SettingRow>

      <SettingRow title="Kategoria" description="Ułatwia rozpoznawanie skrótów przy wpisywaniu">
        <select
          className="st-select"
          value={market.assetType}
          onChange={(e) =>
            onPatchMarket({ assetType: e.target.value as MarketSettings["assetType"] })
          }
        >
          <option value="stock">Akcja / ETF</option>
          <option value="crypto">Kryptowaluta</option>
          <option value="forex">Waluta (Forex)</option>
          <option value="metal">Złoto / Srebro / Metal</option>
        </select>
      </SettingRow>

      <SettingRow
        title="Źródło danych"
        description="Auto wybiera Yahoo z fallbackiem na CoinGecko/Binance"
      >
        <select
          className="st-select"
          value={market.provider}
          onChange={(e) =>
            onPatchMarket({ provider: e.target.value as MarketSettings["provider"] })
          }
        >
          <option value="auto">Automatyczne (zalecane)</option>
          <option value="yahoo">Yahoo Finance (Akcje, ETF, Forex, Futures)</option>
          <option value="coingecko">CoinGecko (Krypto, XAUT, XAGM)</option>
          <option value="binance">Binance (Krypto USDT)</option>
        </select>
      </SettingRow>

      {(market.provider === "coingecko" || market.provider === "auto") && (
        <SettingRow
          title="CoinGecko ID (opcjonalne)"
          description="Np. bitcoin, tether-gold, matrixdock-silver"
        >
          <input
            className="st-input"
            value={market.coingeckoId ?? ""}
            placeholder="opcjonalne"
            onChange={(e) => onPatchMarket({ coingeckoId: e.target.value.trim() || undefined })}
          />
        </SettingRow>
      )}

      <SettingRow title="Zakres wykresu" description="Okres danych wyświetlany na wykresie">
        <select
          className="st-select"
          value={market.range}
          onChange={(e) => onPatchMarket({ range: e.target.value as MarketSettings["range"] })}
        >
          <option value="1d">1 dzień (intraday)</option>
          <option value="5d">5 dni</option>
          <option value="1mo">1 miesiąc</option>
          <option value="3mo">3 miesiące</option>
        </select>
      </SettingRow>

      <SettingRow title="Waluta wyświetlana" description="Np. USD, PLN, EUR">
        <input
          className="st-input"
          style={{ width: 96 }}
          value={market.currencyLabel}
          onChange={(e) => onPatchMarket({ currencyLabel: e.target.value.toUpperCase() })}
        />
      </SettingRow>

      <SettingRow title="Miejsca po przecinku" description="Precyzja wyświetlanej ceny">
        <Stepper
          value={market.decimals}
          min={0}
          max={6}
          step={1}
          onChange={(v) => onPatchMarket({ decimals: v })}
        />
      </SettingRow>

      <SettingRow title="Interwał odświeżania" description="Co ile sekund pobierać nowy kurs">
        <Stepper
          value={market.refreshSeconds}
          min={30}
          max={3600}
          step={30}
          unit="s"
          onChange={(v) => onPatchMarket({ refreshSeconds: v })}
        />
      </SettingRow>

      <SettingRow title="Pokaż wykres" description="Wyświetlaj wykres sparkline pod ceną">
        <Toggle checked={market.showChart} onChange={(v) => onPatchMarket({ showChart: v })} />
      </SettingRow>

      <SettingRow
        title="Pokaż status giełdy"
        description="Wyświetla etykietę GIEŁDA ZAMKNIĘTA poza godzinami sesji"
      >
        <Toggle
          checked={market.showMarketStatus}
          onChange={(v) => onPatchMarket({ showMarketStatus: v })}
        />
      </SettingRow>
    </>
  );
};
