import { describe, expect, it } from "vite-plus/test";
import { formatPercent, formatPrice } from "../src/utils/formatters";
import { parseUserTickerInput } from "../src/utils/marketHelpers";
import { hexToRgba, resolveWidgetStyle } from "../src/utils/styleVars";
import { StyleConfig } from "../src/types/config";

const BASE_STYLE: StyleConfig = {
  preset: "custom",
  accentColor: "#22c55e",
  uiScale: 100,
  fontFamily: "JetBrains Mono",
  fontSizePercent: 110,
  cardBgColor: "#181818",
  cardBgOpacity: 97,
  headerBgColor: "#0c890c",
  headerBgOpacity: 97,
  headerTextColor: "#f4f4f5",
  borderStyle: "none",
  borderWidth: 1,
  borderColor: "#22c55e",
  borderOpacity: 45,
  borderRadius: 0,
  widgetGap: 8,
  positiveColor: "#16c656",
  negativeColor: "#ef4444",
  textColor: "#ececec",
  mutedTextColor: "#8e939a",
};

describe("formatters, styleVars & ticker parsing", () => {
  it("formats prices and signed percentages consistently", () => {
    expect(formatPrice(47737, 2)).toBe("47,737.00");
    expect(formatPrice(4.1423, 4)).toBe("4.1423");
    expect(formatPercent(1.98)).toBe("+1.98%");
    expect(formatPercent(-0.27)).toBe("-0.27%");
  });

  it("converts hex colors to rgba and resolves per-widget style overrides", () => {
    expect(hexToRgba("#0c890c", 50)).toBe("rgba(12, 137, 12, 0.500)");
    expect(hexToRgba("#fff", 100)).toBe("rgba(255, 255, 255, 1.000)");

    const resolved = resolveWidgetStyle(BASE_STYLE, {
      showHeader: false,
      headerBgColor: "#ff0000",
      fontSizePercent: 120,
    });
    expect(resolved.showHeader).toBe(false);
    expect(resolved.accentColor).toBe("#22c55e");
    expect(resolved.headerBg).toBe("rgba(255, 0, 0, 0.970)");
    expect(resolved.fontSizeScale).toBe(1.2);
  });

  it("parses stock aliases, crypto pairs, forex pairs, and tokenized metals", () => {
    expect(parseUserTickerInput("Anthropic", "stock")).toMatchObject({
      symbol: "ANT",
      label: "Anthropic",
      currencyLabel: "USD",
    });
    expect(parseUserTickerInput("CDR.WA", "stock")).toMatchObject({
      symbol: "CDR.WA",
      currencyLabel: "PLN",
    });
    expect(parseUserTickerInput("sol", "crypto")).toMatchObject({
      symbol: "SOL-USD",
      coingeckoId: "solana",
    });
    expect(parseUserTickerInput("EUR/PLN", "forex")).toMatchObject({
      symbol: "EURPLN=X",
      label: "EUR/PLN",
      currencyLabel: "PLN",
      decimals: 4,
    });
    expect(parseUserTickerInput("XAGM", "metal")).toMatchObject({
      symbol: "XAGM-USD",
      coingeckoId: "matrixdock-silver",
    });
    expect(parseUserTickerInput("   ", "stock")).toBeNull();
  });
});
