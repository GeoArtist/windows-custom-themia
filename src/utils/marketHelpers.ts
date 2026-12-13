import { MarketItem, MarketSettings } from "../types/config";

const KNOWN_STOCK_ALIASES: Record<string, { symbol: string; label: string; currency: string }> = {
  NVIDIA: { symbol: "NVDA", label: "NVIDIA", currency: "USD" },
  NVDA: { symbol: "NVDA", label: "NVIDIA", currency: "USD" },
  ANTHROPIC: { symbol: "ANT", label: "Anthropic", currency: "USD" },
  ANTROPHIC: { symbol: "ANT", label: "Anthropic", currency: "USD" },
  ANT: { symbol: "ANT", label: "Anthropic", currency: "USD" },
  INTEL: { symbol: "INTC", label: "Intel", currency: "USD" },
  INTC: { symbol: "INTC", label: "Intel", currency: "USD" },
  AMD: { symbol: "AMD", label: "AMD", currency: "USD" },
  TESLA: { symbol: "TSLA", label: "Tesla", currency: "USD" },
  TSLA: { symbol: "TSLA", label: "Tesla", currency: "USD" },
  SPACEX: { symbol: "SPCX", label: "SpaceX", currency: "USD" },
  SPCX: { symbol: "SPCX", label: "SpaceX", currency: "USD" },
  APPLE: { symbol: "AAPL", label: "Apple", currency: "USD" },
  MICROSOFT: { symbol: "MSFT", label: "Microsoft", currency: "USD" },
  GOOGLE: { symbol: "GOOGL", label: "Alphabet", currency: "USD" },
  AMAZON: { symbol: "AMZN", label: "Amazon", currency: "USD" },
  META: { symbol: "META", label: "Meta", currency: "USD" },
  CDPROJEKT: { symbol: "CDR.WA", label: "CD Projekt", currency: "PLN" },
  ORLEN: { symbol: "PKN.WA", label: "Orlen", currency: "PLN" },
  PKO: { symbol: "PKO.WA", label: "PKO BP", currency: "PLN" },
};

const KNOWN_CRYPTO_IDS: Record<string, { label: string; cgId?: string }> = {
  BTC: { label: "Bitcoin", cgId: "bitcoin" },
  ETH: { label: "Ethereum", cgId: "ethereum" },
  SOL: { label: "Solana", cgId: "solana" },
  XRP: { label: "XRP", cgId: "ripple" },
  ADA: { label: "Cardano", cgId: "cardano" },
  DOGE: { label: "Dogecoin", cgId: "dogecoin" },
  BNB: { label: "BNB", cgId: "binancecoin" },
  LINK: { label: "Chainlink", cgId: "chainlink" },
  AVAX: { label: "Avalanche", cgId: "avalanche-2" },
  SUI: { label: "Sui", cgId: "sui" },
};

export function parseUserTickerInput(
  rawInput: string,
  assetType: MarketSettings["assetType"],
): MarketItem | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();

  if (assetType === "forex") {
    // Handle formats like "USD/PLN", "USDPLN", "EUR-PLN", "USDPLN=X"
    const normalized = upper.replace("=X", "").replace(/[^A-Z]/g, "");
    if (normalized.length === 6) {
      const base = normalized.slice(0, 3);
      const quote = normalized.slice(3, 6);
      return {
        symbol: `${base}${quote}=X`,
        label: `${base}/${quote}`,
        currencyLabel: quote,
        provider: "yahoo",
        decimals: 4,
      };
    }
    const sym = upper.endsWith("=X") ? upper : `${upper}=X`;
    return {
      symbol: sym,
      label: upper.replace("=X", ""),
      currencyLabel: upper.includes("PLN") ? "PLN" : "USD",
      provider: "yahoo",
      decimals: 4,
    };
  }

  if (assetType === "crypto") {
    const cleanPair = upper.replace("/", "-");
    if (cleanPair.includes("-")) {
      const parts = cleanPair.split("-");
      const base = parts[0] ?? cleanPair;
      const quote = parts[1] || "USD";
      const known = KNOWN_CRYPTO_IDS[base];
      return {
        symbol: `${base}-${quote}`,
        label: known ? `${known.label} (${base})` : base,
        currencyLabel: quote,
        provider: "auto",
        coingeckoId: known?.cgId,
        decimals: 2,
      };
    }
    const known = KNOWN_CRYPTO_IDS[cleanPair];
    return {
      symbol: `${cleanPair}-USD`,
      label: known ? `${known.label} (${cleanPair})` : cleanPair,
      currencyLabel: "USD",
      provider: "auto",
      coingeckoId: known?.cgId,
      decimals: 2,
    };
  }

  if (assetType === "metal") {
    if (upper === "XAUT" || upper === "XAUT-USD" || upper === "TETHER GOLD") {
      return {
        symbol: "XAUT-USD",
        label: "Tether Gold (XAUT)",
        currencyLabel: "USD",
        provider: "auto",
        coingeckoId: "tether-gold",
        decimals: 2,
      };
    }
    if (upper === "XAGM" || upper === "XAGM-USD" || upper === "MATRIXDOCK SILVER") {
      return {
        symbol: "XAGM-USD",
        label: "Matrixdock Silver (XAGM)",
        currencyLabel: "USD",
        provider: "auto",
        coingeckoId: "matrixdock-silver",
        decimals: 2,
      };
    }
    if (upper === "GOLD" || upper === "ZŁOTO" || upper === "ZLOTO" || upper === "XAU") {
      return {
        symbol: "GC=F",
        label: "Gold (GC=F)",
        currencyLabel: "USD",
        provider: "yahoo",
        decimals: 2,
      };
    }
    if (upper === "SILVER" || upper === "SREBRO" || upper === "XAG") {
      return {
        symbol: "SI=F",
        label: "Silver (SI=F)",
        currencyLabel: "USD",
        provider: "yahoo",
        decimals: 2,
      };
    }
    return {
      symbol: upper,
      label: upper,
      currencyLabel: "USD",
      provider: "auto",
      decimals: 2,
    };
  }

  // Stocks / ETFs
  const compactKey = upper.replace(/\s+/g, "");
  const alias = KNOWN_STOCK_ALIASES[compactKey];
  if (alias) {
    return {
      symbol: alias.symbol,
      label: alias.label,
      currencyLabel: alias.currency,
      provider: "yahoo",
      decimals: 2,
    };
  }

  const currency = upper.endsWith(".WA")
    ? "PLN"
    : upper.endsWith(".DE") || upper.endsWith(".PA") || upper.endsWith(".AS")
      ? "EUR"
      : upper.endsWith(".L")
        ? "GBP"
        : "USD";

  return {
    symbol: upper,
    label: upper,
    currencyLabel: currency,
    provider: "yahoo",
    decimals: 2,
  };
}
