import React, { useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ArrowLeft,
  Clock,
  CloudSun,
  Coins,
  DollarSign,
  Gem,
  Plus,
  Search,
  TrendingUp,
} from "lucide-react";
import { WIDGET_CATALOG, WidgetCatalogEntry } from "../../defaults/presets";
import { AppConfig, SymbolSearchResult, WidgetConfig } from "../../types/config";
import { parseUserTickerInput } from "../../utils/marketHelpers";
import { resolveWidgetStyle } from "../../utils/styleVars";
import { ClockWidget } from "../widgets/ClockWidget";
import { MarketWidget } from "../widgets/MarketWidget";
import { WeatherWidget } from "../widgets/WeatherWidget";

interface AddWidgetCatalogProps {
  config: AppConfig;
  initialViewId: string;
  initialGroupId: string | null;
  onBack: () => void;
  onAddWidget: (viewId: string, groupId: string | null, widget: WidgetConfig) => void;
}

const CATEGORIES: WidgetCatalogEntry["category"][] = ["Podstawowe", "Rynki (konfigurowalne)"];

export const AddWidgetCatalog: React.FC<AddWidgetCatalogProps> = ({
  config,
  initialViewId,
  initialGroupId,
  onBack,
  onAddWidget,
}) => {
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string>("stock");
  const [targetPath, setTargetPath] = useState(
    `${initialViewId}::${initialGroupId ?? "__standalone__"}`,
  );

  const [draft, setDraft] = useState<WidgetConfig>(() =>
    WIDGET_CATALOG.find((e) => e.key === "stock")!.createWidget(),
  );
  const [tickerInput, setTickerInput] = useState("");
  const [searchResults, setSearchResults] = useState<SymbolSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const allTargets = useMemo(() => {
    const out: { value: string; label: string; viewId: string; groupId: string | null }[] = [];
    for (const v of config.views) {
      out.push({
        value: `${v.id}::__standalone__`,
        label: `${v.name} (bez grupy)`,
        viewId: v.id,
        groupId: null,
      });
      for (const g of v.groups) {
        out.push({
          value: `${v.id}::${g.id}`,
          label: `${v.name} / ${g.title}`,
          viewId: v.id,
          groupId: g.id,
        });
      }
    }
    return out;
  }, [config.views]);

  const activeTarget = allTargets.find((t) => t.value === targetPath) ?? allTargets[0];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return WIDGET_CATALOG;
    return WIDGET_CATALOG.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [search]);

  const selectedEntry = WIDGET_CATALOG.find((e) => e.key === selectedKey) ?? WIDGET_CATALOG[0]!;

  const selectCatalogEntry = (entry: WidgetCatalogEntry) => {
    setSelectedKey(entry.key);
    setDraft(entry.createWidget());
    setTickerInput("");
    setSearchResults([]);
  };

  const resolvedStyle = useMemo(
    () => resolveWidgetStyle(config.style, draft.styleOverride),
    [config.style, draft.styleOverride],
  );

  const applyTypedTicker = (raw: string) => {
    if (!draft.market || !raw.trim()) return;
    const parsed = parseUserTickerInput(raw, draft.market.assetType);
    if (!parsed) return;
    const title =
      draft.market.assetType === "forex"
        ? parsed.label.toUpperCase()
        : parsed.label.toUpperCase().includes(parsed.symbol.toUpperCase())
          ? parsed.label.toUpperCase()
          : `${parsed.label.toUpperCase()} (${parsed.symbol.toUpperCase()})`;

    setDraft({
      ...draft,
      name: parsed.label,
      market: {
        ...draft.market,
        symbol: parsed.symbol,
        displayTitle: title,
        currencyLabel: parsed.currencyLabel,
        provider: parsed.provider ?? draft.market.provider,
        coingeckoId: parsed.coingeckoId,
        decimals: parsed.decimals ?? draft.market.decimals,
        items: [],
      },
    });
    setSearchResults([]);
  };

  const handleSearchYahoo = async () => {
    if (!tickerInput.trim()) return;
    setSearching(true);
    try {
      const res = await invoke<SymbolSearchResult[]>("search_market_symbols", {
        query: tickerInput,
      });
      setSearchResults(res.slice(0, 6));
    } finally {
      setSearching(false);
    }
  };

  const handlePickSearchResult = (s: SymbolSearchResult) => {
    if (!draft.market) return;
    const cur = s.symbol.endsWith(".WA") || s.symbol.includes("PLN") ? "PLN" : "USD";
    setDraft({
      ...draft,
      name: s.shortName.slice(0, 22),
      market: {
        ...draft.market,
        symbol: s.symbol,
        displayTitle: `${s.shortName.toUpperCase()} (${s.symbol})`,
        currencyLabel: cur,
        provider: draft.market.assetType === "crypto" ? "auto" : "yahoo",
        items: [],
      },
    });
    setTickerInput(s.symbol);
    setSearchResults([]);
  };

  const renderIcon = (icon: WidgetCatalogEntry["icon"]) => {
    if (icon === "clock") return <Clock size={18} />;
    if (icon === "weather") return <CloudSun size={18} />;
    if (icon === "crypto") return <Coins size={18} />;
    if (icon === "forex") return <DollarSign size={18} />;
    if (icon === "metal") return <Gem size={18} />;
    return <TrendingUp size={18} />;
  };

  const handleConfirmAdd = () => {
    if (!activeTarget) return;
    let finalWidget = draft;
    if (draft.kind === "market" && draft.market && tickerInput.trim()) {
      const parsed = parseUserTickerInput(tickerInput, draft.market.assetType);
      if (parsed && parsed.symbol.toUpperCase() !== draft.market.symbol.toUpperCase()) {
        const title =
          draft.market.assetType === "forex"
            ? parsed.label.toUpperCase()
            : `${parsed.label.toUpperCase()} (${parsed.symbol.toUpperCase()})`;
        finalWidget = {
          ...draft,
          name: parsed.label,
          market: {
            ...draft.market,
            symbol: parsed.symbol,
            displayTitle: title,
            currencyLabel: parsed.currencyLabel,
            provider: parsed.provider ?? draft.market.provider,
            coingeckoId: parsed.coingeckoId,
            items: [],
          },
        };
      }
    }

    onAddWidget(activeTarget.viewId, activeTarget.groupId, {
      ...finalWidget,
      id: `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    });
  };

  return (
    <div className="catalog-shell">
      <div className="catalog-topbar">
        <button type="button" className="st-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Wstecz
        </button>

        <div className="catalog-target">
          <span>Dodawanie do:</span>
          <select
            className="st-select"
            value={activeTarget?.value ?? ""}
            onChange={(e) => setTargetPath(e.target.value)}
          >
            {allTargets.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="catalog-search">
          <Search size={14} />
          <input
            placeholder="Filtruj typy widżetów..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="catalog-body">
        <div className="catalog-left">
          {CATEGORIES.map((cat) => {
            const items = filtered.filter((f) => f.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat} className="catalog-category">
                <div className="st-group-heading">{cat.toUpperCase()}</div>
                <div className="catalog-grid">
                  {items.map((item) => {
                    const selected = item.key === selectedEntry.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className={`catalog-card ${selected ? "catalog-card--selected" : ""}`}
                        onClick={() => selectCatalogEntry(item)}
                      >
                        <div className="catalog-card__icon">{renderIcon(item.icon)}</div>
                        <div className="catalog-card__text">
                          <div className="catalog-card__title">{item.title}</div>
                          <div className="catalog-card__desc">{item.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {draft.kind === "market" && draft.market && (
            <div className="catalog-custom-ticker" style={{ marginTop: 18 }}>
              <div className="st-group-heading" style={{ marginTop: 0 }}>
                WPISZ CO MA WYŚWIETLAĆ TEN WIDŻET
              </div>

              <div className="st-search-box">
                <input
                  className="st-input"
                  placeholder={selectedEntry.placeholder}
                  value={tickerInput}
                  onChange={(e) => setTickerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applyTypedTicker(tickerInput);
                  }}
                />
                <button
                  type="button"
                  className="st-btn st-btn--primary"
                  onClick={() => applyTypedTicker(tickerInput)}
                >
                  Ustaw
                </button>
                <button
                  type="button"
                  className="st-btn"
                  onClick={handleSearchYahoo}
                  disabled={searching}
                  title="Szukaj w Yahoo Finance po nazwie"
                >
                  <Search size={13} /> {searching ? "..." : "Szukaj"}
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="st-search-results">
                  {searchResults.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      className="st-search-results__item"
                      onClick={() => handlePickSearchResult(s)}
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

              <div className="catalog-inline-fields" style={{ marginTop: 10 }}>
                <label className="catalog-field">
                  <span>Symbol (Ticker)</span>
                  <input
                    className="st-input"
                    value={draft.market.symbol}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        market: { ...draft.market!, symbol: e.target.value.trim() },
                      })
                    }
                  />
                </label>

                <label className="catalog-field">
                  <span>Tytuł na pasku</span>
                  <input
                    className="st-input"
                    value={draft.market.displayTitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        name: e.target.value || draft.name,
                        market: { ...draft.market!, displayTitle: e.target.value },
                      })
                    }
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="catalog-preview">
          <div className="catalog-preview__card-wrap">
            {draft.kind === "clock" && draft.clock && (
              <ClockWidget settings={draft.clock} style={resolvedStyle} colSpan={1} />
            )}
            {draft.kind === "weather" && draft.weather && (
              <WeatherWidget
                previewMode
                settings={draft.weather}
                style={resolvedStyle}
                colSpan={1}
              />
            )}
            {draft.kind === "market" && draft.market && (
              <MarketWidget previewMode settings={draft.market} style={resolvedStyle} colSpan={1} />
            )}
          </div>

          <div className="catalog-preview__meta">
            <h3>{selectedEntry.title}</h3>
            <p>{selectedEntry.description}</p>
            <button
              type="button"
              className="st-btn st-btn--primary"
              disabled={!activeTarget}
              onClick={handleConfirmAdd}
            >
              <Plus size={15} /> Dodaj do {activeTarget?.label}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
