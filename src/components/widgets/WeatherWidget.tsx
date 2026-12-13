import React, { useCallback, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { useAutoRefresh } from "../../hooks/useAutoRefresh";
import { tauriBackend } from "../../services/backend";
import { WeatherData, WeatherSettings } from "../../types/config";
import { ResolvedWidgetStyle } from "../../utils/styleVars";
import { WidgetCard } from "./WidgetCard";

interface WeatherWidgetProps {
  settings: WeatherSettings;
  style: ResolvedWidgetStyle;
  colSpan: number;
  editMode?: boolean;
  previewMode?: boolean;
  onOpenSettings?: () => void;
}

const PREVIEW_WEATHER: WeatherData = {
  temperature: 1,
  apparentTemperature: -3,
  humidity: 92,
  windSpeed: 13,
  weatherCode: 51,
  conditionLabel: "Light drizzle",
  iconKey: "drizzle",
  isDay: true,
  unitSymbol: "°C",
  windUnitLabel: "km/h",
  updatedAt: 0,
};

function renderWeatherIcon(iconKey: string) {
  const props = { size: 44, strokeWidth: 1.4 };
  switch (iconKey) {
    case "sun":
      return <Sun {...props} />;
    case "moon":
      return <Moon {...props} />;
    case "partly-cloudy":
      return <CloudSun {...props} />;
    case "moon-cloud":
      return <CloudMoon {...props} />;
    case "fog":
      return <CloudFog {...props} />;
    case "drizzle":
      return <CloudDrizzle {...props} />;
    case "rain":
      return <CloudRain {...props} />;
    case "snow":
      return <CloudSnow {...props} />;
    case "thunderstorm":
      return <CloudLightning {...props} />;
    default:
      return <Cloud {...props} />;
  }
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  settings,
  style,
  colSpan,
  editMode,
  previewMode = false,
  onOpenSettings,
}) => {
  const [data, setData] = useState<WeatherData | null>(previewMode ? PREVIEW_WEATHER : null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (force = false) => {
      if (previewMode) return;
      try {
        const res = await tauriBackend.invoke<WeatherData>("fetch_weather", {
          latitude: settings.latitude,
          longitude: settings.longitude,
          unit: settings.unit,
          windUnit: settings.windUnit,
          force,
        });
        setData(res);
        setError(null);
      } catch (err) {
        setError(String(err));
      }
    },
    [previewMode, settings.latitude, settings.longitude, settings.unit, settings.windUnit],
  );

  useAutoRefresh(load, settings.refreshSeconds || 600, 60, previewMode);

  const headerRight = (
    <span className="weather-header-location" title={settings.regionLabel}>
      <MapPin size={10} />
      <span>{settings.regionLabel || settings.cityName}</span>
    </span>
  );

  return (
    <WidgetCard
      title={settings.headerTitle || "POGODA"}
      headerRight={headerRight}
      style={style}
      colSpan={colSpan}
      editMode={editMode}
      onOpenSettings={onOpenSettings}
    >
      {error && !data ? (
        <div className="widget-error">{error}</div>
      ) : !data ? (
        <div className="widget-loading">Ładowanie pogody...</div>
      ) : (
        <div className="weather-widget">
          <div className="weather-widget__main">
            <div className="weather-widget__icon">{renderWeatherIcon(data.iconKey)}</div>
            <div className="weather-widget__temp-block">
              <div className="weather-widget__temp-row">
                <span
                  className="weather-widget__temp"
                  style={{ fontSize: `${Math.round(38 * style.fontSizeScale)}px` }}
                >
                  {Math.round(data.temperature)}
                </span>
                <span
                  className="weather-widget__unit"
                  style={{
                    color: style.mutedTextColor,
                    fontSize: `${Math.round(16 * style.fontSizeScale)}px`,
                  }}
                >
                  {data.unitSymbol}
                </span>
              </div>
              <div
                className="weather-widget__condition"
                style={{
                  color: style.mutedTextColor,
                  fontSize: `${Math.round(11 * style.fontSizeScale)}px`,
                }}
              >
                {data.conditionLabel}
              </div>
            </div>
          </div>

          {settings.showDetails && (
            <div className="weather-widget__metrics">
              <div className="weather-metric">
                <Thermometer
                  size={12}
                  className="weather-metric__icon"
                  style={{ color: style.accentColor }}
                />
                <span className="weather-metric__label" style={{ color: style.mutedTextColor }}>
                  ODCZUWALNA
                </span>
                <span className="weather-metric__value">
                  {Math.round(data.apparentTemperature)}
                  {data.unitSymbol}
                </span>
              </div>
              <div className="weather-metric">
                <Droplets
                  size={12}
                  className="weather-metric__icon"
                  style={{ color: style.accentColor }}
                />
                <span className="weather-metric__label" style={{ color: style.mutedTextColor }}>
                  WILGOTNOŚĆ
                </span>
                <span className="weather-metric__value">{data.humidity}%</span>
              </div>
              <div className="weather-metric">
                <Wind
                  size={12}
                  className="weather-metric__icon"
                  style={{ color: style.accentColor }}
                />
                <span className="weather-metric__label" style={{ color: style.mutedTextColor }}>
                  WIATR
                </span>
                <span className="weather-metric__value">
                  {Math.round(data.windSpeed)} {data.windUnitLabel}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </WidgetCard>
  );
};
