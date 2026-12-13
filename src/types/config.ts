export interface AppConfig {
  version: number;
  general: GeneralConfig;
  style: StyleConfig;
  displays: Record<string, DisplayConfig>;
  views: ViewConfig[];
}

interface GeneralConfig {
  language: string;
  autostart: boolean;
  defaultViewId: string;
  pinMode: "desktop" | "normal" | "always_on_top";
  editMode: boolean;
  widgetsVisible: boolean;
  reduceEffects: boolean;
}

export type StyleSnapshot = Omit<StyleConfig, "preset" | "customSnapshot">;

export interface StyleConfig {
  preset: string;
  accentColor: string;
  uiScale: number;
  fontFamily: string;
  fontSizePercent: number;
  cardBgColor: string;
  cardBgOpacity: number;
  headerBgColor: string;
  headerBgOpacity: number;
  headerTextColor: string;
  borderStyle: "none" | "solid" | "dashed";
  borderWidth: number;
  borderColor: string;
  borderOpacity: number;
  borderRadius: number;
  widgetGap: number;
  positiveColor: string;
  negativeColor: string;
  textColor: string;
  mutedTextColor: string;
  customSnapshot?: StyleSnapshot;
}

export interface DisplayConfig {
  enabled: boolean;
  viewId: string;
  widgetScale: number;
  showViewBar: boolean;
  viewBarPosition: "bottom-left" | "bottom-right" | "top-left" | "top-right";
  viewBarSize: "M" | "L" | "XL";
  viewBarShowLabels: boolean;
}

export interface StandaloneWidget {
  x: number;
  y: number;
  width: number;
  height?: number;
  widget: WidgetConfig;
}

export interface ViewConfig {
  id: string;
  name: string;
  icon: string;
  groups: GroupConfig[];
  standaloneWidgets?: StandaloneWidget[];
}

export interface GroupConfig {
  id: string;
  title: string;
  icon: string;
  headerPosition: "top" | "bottom" | "hidden";
  transparentBg: boolean;
  borderMode: "hidden" | "visible";
  fillMode: "theme" | "none";
  collapsed: boolean;
  x: number;
  y: number;
  width: number;
  height?: number;
  columns: number;
  widgets: WidgetConfig[];
}

type WidgetKind = "clock" | "weather" | "market";

export interface WidgetConfig {
  id: string;
  kind: WidgetKind;
  name: string;
  colSpan: number;
  width?: number;
  height?: number;
  styleOverride: WidgetStyleOverride;
  clock?: ClockSettings;
  weather?: WeatherSettings;
  market?: MarketSettings;
}

export interface WidgetStyleOverride {
  showHeader?: boolean;
  headerBgColor?: string;
  headerTextColor?: string;
  cardBgColor?: string;
  cardBgOpacity?: number;
  borderStyle?: "none" | "solid" | "dashed";
  borderColor?: string;
  borderRadius?: number;
  fontFamily?: string;
  fontSizePercent?: number;
  positiveColor?: string;
  negativeColor?: string;
  minHeight?: number;
}

export interface ClockSettings {
  showSeconds: boolean;
  use24h: boolean;
  showDate: boolean;
  dateLocale: string;
  timezone: string;
  headerTitle: string;
}

export interface WeatherSettings {
  headerTitle: string;
  cityName: string;
  regionLabel: string;
  latitude: number;
  longitude: number;
  unit: "C" | "F";
  windUnit: "kmh" | "mph" | "ms";
  refreshSeconds: number;
  showDetails: boolean;
}

export interface MarketItem {
  symbol: string;
  label: string;
  currencyLabel: string;
  provider?: "auto" | "yahoo" | "coingecko" | "binance";
  coingeckoId?: string;
  decimals?: number;
}

export interface MarketSettings {
  symbol: string;
  displayTitle: string;
  assetType: "crypto" | "forex" | "metal" | "stock";
  provider: "auto" | "yahoo" | "coingecko" | "binance";
  coingeckoId?: string;
  currencyLabel: string;
  range: "1d" | "5d" | "1mo" | "3mo";
  decimals: number;
  refreshSeconds: number;
  showChart: boolean;
  showMarketStatus: boolean;
  items?: MarketItem[];
  displayMode?: "auto" | "list" | "cards";
}

export interface MonitorInfo {
  id: string;
  index: number;
  name: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface WeatherData {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  conditionLabel: string;
  iconKey: string;
  isDay: boolean;
  unitSymbol: string;
  windUnitLabel: string;
  updatedAt: number;
}

export interface CitySearchResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  displayLabel: string;
}

export interface ChartPoint {
  timestamp: number;
  value: number;
}

export interface MarketQuote {
  symbol: string;
  price: number;
  previousClose: number;
  changePercent: number;
  currency: string;
  marketState: "OPEN" | "CLOSED" | "PRE" | "POST" | "24/7";
  points: ChartPoint[];
  minIndex: number;
  maxIndex: number;
  firstTimeLabel: string;
  lastTimeLabel: string;
  providerUsed: string;
  updatedAt: number;
}

export interface SymbolSearchResult {
  symbol: string;
  shortName: string;
  exchange: string;
  quoteType: string;
}
