import React, { useCallback, useEffect, useState } from "react";
import { Moon } from "lucide-react";
import { useAutoRefresh } from "../../hooks/useAutoRefresh";
import { tauriBackend } from "../../services/backend";
import { MarketQuote, MarketSettings } from "../../types/config";
import { formatPercent, formatPrice } from "../../utils/formatters";
import { hexToRgba, ResolvedWidgetStyle } from "../../utils/styleVars";
import { SparklineChart } from "./SparklineChart";
import { WidgetCard } from "./WidgetCard";

interface MarketWidgetProps {
  settings: MarketSettings;
  style: ResolvedWidgetStyle;
  colSpan: number;
  editMode?: boolean;
  previewMode?: boolean;
  onOpenSettings?: () => void;
}

function buildPreviewQuote(settings: MarketSettings): MarketQuote {
  const sym = settings.symbol.toUpperCase();
  const base = sym.includes("BTC")
    ? 47737
    : sym.includes("ETH")
      ? 1458.77
      : sym.includes("USDPLN")
        ? 4.14
        : sym.includes("EURPLN")
          ? 4.46
          : sym.includes("XAUT")
            ? 3705.46
            : sym.includes("XAGM")
              ? 45.17
              : sym === "NVDA"
                ? 127.53
                : sym === "ANT"
                  ? 121.64
                  : sym === "INTC"
                    ? 54.65
                    : sym === "AMD"
                      ? 420.28
                      : sym === "TSLA"
                        ? 349.17
                        : sym === "SPCX"
                          ? 144.76
                          : 184.25;

  const isNeg = sym.includes("XAUT") || sym.includes("XAGM") || sym === "INTC";
  const now = Math.floor(Date.now() / 1000);
  const wave = [
    0.0, 0.002, -0.001, 0.004, 0.009, 0.014, 0.011, 0.006, 0.003, -0.004, -0.002, 0.005, 0.008,
  ];
  const points = wave.map((delta, i) => ({
    timestamp: now - (wave.length - 1 - i) * 3600,
    value: base * (1 + (isNeg ? -delta : delta)),
  }));

  let minIndex = 0;
  let maxIndex = 0;
  points.forEach((p, idx) => {
    const curMin = points[minIndex];
    const curMax = points[maxIndex];
    if (curMin && p.value < curMin.value) minIndex = idx;
    if (curMax && p.value > curMax.value) maxIndex = idx;
  });

  return {
    symbol: settings.symbol,
    price: base,
    previousClose: base * (isNeg ? 1.004 : 0.985),
    changePercent: isNeg ? -0.42 : 1.52,
    currency: settings.currencyLabel || "USD",
    marketState: settings.showMarketStatus ? "CLOSED" : "24/7",
    points,
    minIndex,
    maxIndex,
    firstTimeLabel: "09:00",
    lastTimeLabel: "12:15",
    providerUsed: "preview",
    updatedAt: now,
  };
}

export const MarketWidget: React.FC<MarketWidgetProps> = ({
  settings,
  style,
  colSpan,
  editMode,
  previewMode = false,
  onOpenSettings,
}) => {
  const [quote, setQuote] = useState<MarketQuote | null>(() =>
    previewMode ? buildPreviewQuote(settings) : null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (previewMode) {
      setQuote(buildPreviewQuote(settings));
    }
  }, [previewMode, settings]);

  const load = useCallback(
    async (force = false) => {
      if (previewMode) return;
      try {
        const res = await tauriBackend.invoke<MarketQuote>("fetch_market_quote", {
          symbol: settings.symbol,
          assetType: settings.assetType,
          provider: settings.provider,
          coingeckoId: settings.coingeckoId ?? null,
          range: settings.range,
          force,
        });
        setQuote(res);
        setError(null);
      } catch (err) {
        setError(String(err));
      }
    },
    [
      previewMode,
      settings.symbol,
      settings.assetType,
      settings.provider,
      settings.coingeckoId,
      settings.range,
    ],
  );

  useAutoRefresh(load, settings.refreshSeconds || 90, 30, previewMode);

  const isPositive = (quote?.changePercent ?? 0) >= 0;
  const trendColor = isPositive ? style.positiveColor : style.negativeColor;
  const currency = settings.currencyLabel || quote?.currency || "USD";
  const showClosedBadge = settings.showMarketStatus && quote && quote.marketState === "CLOSED";

  return (
    <WidgetCard
      title={settings.displayTitle || settings.symbol}
      style={style}
      colSpan={colSpan}
      editMode={editMode}
      onOpenSettings={onOpenSettings}
    >
      {error && !quote ? (
        <div className="widget-error">{error}</div>
      ) : !quote ? (
        <div className="widget-loading">Ładowanie {settings.symbol}...</div>
      ) : (
        <div className="market-widget">
          <div className="market-widget__top">
            <span
              className="market-widget__badge"
              style={{
                color: trendColor,
                backgroundColor: hexToRgba(trendColor, 16),
                fontSize: `${Math.round(11 * style.fontSizeScale)}px`,
              }}
            >
              {formatPercent(quote.changePercent)}
            </span>

            <div className="market-widget__price-row">
              <span
                className="market-widget__price"
                style={{ fontSize: `${Math.round(24 * style.fontSizeScale)}px` }}
              >
                {formatPrice(quote.price, settings.decimals)}
              </span>
              <span
                className="market-widget__currency"
                style={{
                  color: style.mutedTextColor,
                  fontSize: `${Math.round(11 * style.fontSizeScale)}px`,
                }}
              >
                {currency}
              </span>
            </div>

            {showClosedBadge && (
              <div className="market-widget__status-pill">
                <Moon size={10} />
                <span>GIEŁDA ZAMKNIĘTA</span>
              </div>
            )}
          </div>

          {settings.showChart && (
            <div className="market-widget__chart">
              <SparklineChart
                points={quote.points}
                minIndex={quote.minIndex}
                maxIndex={quote.maxIndex}
                firstTimeLabel={quote.firstTimeLabel}
                lastTimeLabel={quote.lastTimeLabel}
                color={trendColor}
                decimals={settings.decimals}
                currency={currency}
                height={showClosedBadge ? 66 : 90}
              />
            </div>
          )}
        </div>
      )}
    </WidgetCard>
  );
};
