import { UnlistenFn } from "@tauri-apps/api/event";
import { BackendGateway } from "../services/backend";
import { AppConfig, MarketQuote, MonitorInfo, WeatherData, WidgetConfig } from "../types/config";

function makeStock(id: string, name: string, symbol: string, title: string): WidgetConfig {
  return {
    id,
    kind: "market",
    name,
    colSpan: 1,
    styleOverride: {},
    market: {
      symbol,
      displayTitle: title,
      assetType: "stock",
      provider: "yahoo",
      currencyLabel: "USD",
      range: "1d",
      decimals: 2,
      refreshSeconds: 120,
      showChart: true,
      showMarketStatus: true,
    },
  };
}

function buildDemoConfig(editMode: boolean): AppConfig {
  return {
    version: 5,
    general: {
      language: "pl",
      autostart: false,
      defaultViewId: "home",
      pinMode: "desktop",
      editMode,
      widgetsVisible: true,
      reduceEffects: false,
    },
    style: {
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
    },
    displays: {
      "monitor-0": {
        enabled: true,
        viewId: "home",
        widgetScale: 100,
        showViewBar: true,
        viewBarPosition: "bottom-left",
        viewBarSize: "M",
        viewBarShowLabels: true,
      },
      "monitor-1": {
        enabled: false,
        viewId: "home",
        widgetScale: 100,
        showViewBar: false,
        viewBarPosition: "bottom-left",
        viewBarSize: "M",
        viewBarShowLabels: true,
      },
    },
    views: [
      {
        id: "home",
        name: "Home",
        icon: "home",
        groups: [
          {
            id: "group-main",
            title: "Group",
            icon: "folder",
            headerPosition: "top",
            transparentBg: true,
            borderMode: "hidden",
            fillMode: "theme",
            collapsed: false,
            x: 36,
            y: 36,
            width: 736,
            columns: 2,
            widgets: [
              {
                id: "w-clock",
                kind: "clock",
                name: "Zegar",
                colSpan: 1,
                styleOverride: { showHeader: false },
                clock: {
                  showSeconds: true,
                  use24h: true,
                  showDate: true,
                  dateLocale: "en-US",
                  timezone: "local",
                  headerTitle: "ZEGAR",
                },
              },
              {
                id: "w-weather",
                kind: "weather",
                name: "Pogoda",
                colSpan: 1,
                styleOverride: {},
                weather: {
                  cityName: "Olsztyn",
                  regionLabel: "Olsztyn, Warmia-Masuria",
                  latitude: 53.7784,
                  longitude: 20.4801,
                  unit: "C",
                  windUnit: "kmh",
                  refreshSeconds: 600,
                  showDetails: true,
                  headerTitle: "POGODA",
                },
              },
              {
                id: "w-btc",
                kind: "market",
                name: "Bitcoin",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "BTC-USD",
                  displayTitle: "BITCOIN (BTC)",
                  assetType: "crypto",
                  provider: "auto",
                  coingeckoId: "bitcoin",
                  currencyLabel: "USD",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 90,
                  showChart: true,
                  showMarketStatus: false,
                },
              },
              {
                id: "w-eth",
                kind: "market",
                name: "Ethereum",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "ETH-USD",
                  displayTitle: "ETHEREUM (ETH)",
                  assetType: "crypto",
                  provider: "auto",
                  coingeckoId: "ethereum",
                  currencyLabel: "USD",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 90,
                  showChart: true,
                  showMarketStatus: false,
                },
              },
              {
                id: "w-usdpln",
                kind: "market",
                name: "Dolar",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "USDPLN=X",
                  displayTitle: "USD/PLN",
                  assetType: "forex",
                  provider: "yahoo",
                  currencyLabel: "PLN",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 120,
                  showChart: true,
                  showMarketStatus: true,
                },
              },
              {
                id: "w-eurpln",
                kind: "market",
                name: "Euro",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "EURPLN=X",
                  displayTitle: "EUR/PLN",
                  assetType: "forex",
                  provider: "yahoo",
                  currencyLabel: "PLN",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 120,
                  showChart: true,
                  showMarketStatus: true,
                },
              },
              {
                id: "w-xaut",
                kind: "market",
                name: "Gold",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "XAUT-USD",
                  displayTitle: "TETHER GOLD (XAUT)",
                  assetType: "metal",
                  provider: "auto",
                  coingeckoId: "tether-gold",
                  currencyLabel: "USD",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 120,
                  showChart: true,
                  showMarketStatus: false,
                },
              },
              {
                id: "w-xagm",
                kind: "market",
                name: "Silver",
                colSpan: 1,
                styleOverride: {},
                market: {
                  symbol: "XAGM-USD",
                  displayTitle: "MATRIXDOCK SILVER (XAGM)",
                  assetType: "metal",
                  provider: "auto",
                  coingeckoId: "matrixdock-silver",
                  currencyLabel: "USD",
                  range: "1d",
                  decimals: 2,
                  refreshSeconds: 120,
                  showChart: true,
                  showMarketStatus: false,
                },
              },
            ],
          },
          {
            id: "group-stocks",
            title: "Akcje",
            icon: "trending-up",
            headerPosition: "top",
            transparentBg: true,
            borderMode: "hidden",
            fillMode: "theme",
            collapsed: false,
            x: 792,
            y: 36,
            width: 736,
            columns: 2,
            widgets: [
              makeStock("w-nvda", "NVIDIA", "NVDA", "NVIDIA (NVDA)"),
              makeStock("w-ant", "Anthropic", "ANT", "ANTHROPIC (ANT)"),
              makeStock("w-intc", "Intel", "INTC", "INTEL (INTC)"),
              makeStock("w-amd", "AMD", "AMD", "AMD (AMD)"),
              makeStock("w-tsla", "Tesla", "TSLA", "TESLA (TSLA)"),
              makeStock("w-spcx", "SpaceX", "SPCX", "SPACEX (SPCX)"),
            ],
          },
        ],
        standaloneWidgets: [],
      },
      {
        id: "work",
        name: "Widok 2",
        icon: "layers",
        groups: [],
        standaloneWidgets: [],
      },
    ],
  };
}

interface QuoteSeed {
  price: number;
  pct: number;
  currency: string;
  closed: boolean;
  wave: number[];
}

const DEMO_QUOTES: Record<string, QuoteSeed> = {
  "BTC-USD": {
    price: 48343.21,
    pct: 1.56,
    currency: "USD",
    closed: false,
    wave: [0, 0.002, 0.001, 0.004, 0.006, 0.005, 0.009, 0.011, 0.014, 0.018, 0.016],
  },
  "ETH-USD": {
    price: 1485.56,
    pct: 1.91,
    currency: "USD",
    closed: false,
    wave: [0, 0.003, 0.001, 0.005, 0.008, 0.006, 0.012, 0.015, 0.019, 0.017, 0.019],
  },
  "USDPLN=X": {
    price: 4.14,
    pct: -0.46,
    currency: "PLN",
    closed: true,
    wave: [0.004, 0.002, 0.005, 0.003, 0.001, -0.002, -0.004, -0.003, -0.005, -0.004],
  },
  "EURPLN=X": {
    price: 4.46,
    pct: -0.27,
    currency: "PLN",
    closed: true,
    wave: [0.003, 0.001, 0.002, 0, -0.001, -0.003, -0.002, -0.004, -0.003, -0.002],
  },
  "XAUT-USD": {
    price: 3708.13,
    pct: 0.42,
    currency: "USD",
    closed: false,
    wave: [-0.001, 0, 0.002, 0.001, 0.003, 0.005, 0.004, 0.006, 0.005, 0.004],
  },
  "XAGM-USD": {
    price: 45.17,
    pct: -0.77,
    currency: "USD",
    closed: false,
    wave: [0.005, 0.004, 0.006, 0.003, 0.001, -0.002, -0.006, -0.009, -0.007, -0.008],
  },
  NVDA: {
    price: 127.53,
    pct: 1.56,
    currency: "USD",
    closed: true,
    wave: [-0.002, 0.001, 0.003, 0.002, 0.006, 0.008, 0.011, 0.015, 0.013, 0.016],
  },
  ANT: {
    price: 121.64,
    pct: 4.68,
    currency: "USD",
    closed: true,
    wave: [0, 0.006, 0.009, 0.014, 0.019, 0.024, 0.031, 0.038, 0.044, 0.047],
  },
  INTC: {
    price: 54.65,
    pct: 2.57,
    currency: "USD",
    closed: true,
    wave: [0, 0.004, 0.007, 0.012, 0.018, 0.022, 0.025, 0.023, 0.026, 0.025],
  },
  AMD: {
    price: 420.28,
    pct: 3.15,
    currency: "USD",
    closed: true,
    wave: [0.002, 0.005, 0.009, 0.015, 0.021, 0.028, 0.026, 0.032, 0.03, 0.031],
  },
  TSLA: {
    price: 349.17,
    pct: 0.37,
    currency: "USD",
    closed: true,
    wave: [-0.004, -0.002, 0.001, -0.001, 0.002, 0.005, 0.004, 0.003, 0.004, 0.003],
  },
  SPCX: {
    price: 144.76,
    pct: 3.98,
    currency: "USD",
    closed: true,
    wave: [0, 0.005, 0.008, 0.014, 0.02, 0.025, 0.031, 0.036, 0.038, 0.04],
  },
};

const DEMO_WEATHER: WeatherData = {
  temperature: 1,
  apparentTemperature: -3,
  humidity: 88,
  windSpeed: 13,
  weatherCode: 51,
  conditionLabel: "Light drizzle",
  iconKey: "drizzle",
  isDay: true,
  unitSymbol: "°C",
  windUnitLabel: "km/h",
  updatedAt: 1797150000,
};

const DEMO_MONITORS: MonitorInfo[] = [
  {
    id: "monitor-0",
    index: 0,
    name: "\\\\.\\DISPLAY1",
    label: "Ekran 1 (Główny)",
    x: 0,
    y: 0,
    width: 2560,
    height: 1440,
    scaleFactor: 1,
    isPrimary: true,
  },
  {
    id: "monitor-1",
    index: 1,
    name: "\\\\.\\DISPLAY2",
    label: "Ekran 2",
    x: 2560,
    y: 0,
    width: 1920,
    height: 1080,
    scaleFactor: 1,
    isPrimary: false,
  },
];

function makeDemoQuote(symbol: string): MarketQuote {
  const seed = DEMO_QUOTES[symbol.toUpperCase()] ?? DEMO_QUOTES["BTC-USD"]!;
  const now = 1797150000;
  const points = seed.wave.map((delta, i) => ({
    timestamp: now - (seed.wave.length - 1 - i) * 3600,
    value: seed.price * (1 + delta),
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
    symbol,
    price: seed.price,
    previousClose: seed.price / (1 + seed.pct / 100),
    changePercent: seed.pct,
    currency: seed.currency,
    marketState: seed.closed ? "CLOSED" : "24/7",
    points,
    minIndex,
    maxIndex,
    firstTimeLabel: "08:00",
    lastTimeLabel: "13:30",
    providerUsed: "demo",
    updatedAt: now,
  };
}

export function createDemoBackend(editMode: boolean): BackendGateway {
  let state = buildDemoConfig(editMode);
  const noopUnlisten: UnlistenFn = () => {};

  return {
    async invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
      switch (command) {
        case "get_config":
          return state as T;
        case "save_app_config":
          if (args?.newConfig) state = args.newConfig as AppConfig;
          return state as T;
        case "get_monitors":
          return DEMO_MONITORS as T;
        case "get_installed_fonts":
          return ["JetBrains Mono", "IBM Plex Mono", "Share Tech Mono", "Space Mono"] as T;
        case "fetch_weather":
          return DEMO_WEATHER as T;
        case "fetch_market_quote":
          return makeDemoQuote(String(args?.symbol ?? "BTC-USD")) as T;
        default:
          return undefined as T;
      }
    },
    async listen<T>(_event: string, _handler: (payload: T) => void): Promise<UnlistenFn> {
      return noopUnlisten;
    },
  };
}
