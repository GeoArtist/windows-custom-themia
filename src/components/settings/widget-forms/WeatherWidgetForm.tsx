import React, { useState } from "react";
import { Search } from "lucide-react";
import { tauriBackend } from "../../../services/backend";
import { CitySearchResult, WeatherSettings } from "../../../types/config";
import { SettingRow, Toggle } from "../Controls";

interface WeatherWidgetFormProps {
  weather: WeatherSettings;
  onPatch: (patch: Partial<WeatherSettings>) => void;
}

export const WeatherWidgetForm: React.FC<WeatherWidgetFormProps> = ({ weather, onPatch }) => {
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async () => {
    if (cityQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await tauriBackend.invoke<CitySearchResult[]>("search_cities", {
        query: cityQuery.trim(),
      });
      setCityResults(res);
    } catch {
      setCityResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div className="st-group-heading">PARAMETRY POGODY</div>

      <div className="st-search-box">
        <input
          className="st-input"
          placeholder="Wyszukaj miasto (np. Olsztyn, Warszawa, Kraków)..."
          value={cityQuery}
          onChange={(e) => setCityQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        />
        <button type="button" className="st-btn" onClick={handleSearch} disabled={searching}>
          <Search size={13} /> {searching ? "Szukam..." : "Szukaj"}
        </button>
      </div>

      {cityResults.length > 0 && (
        <div className="st-search-results">
          {cityResults.map((c, idx) => (
            <button
              key={`${c.name}-${idx}`}
              type="button"
              className="st-search-results__item"
              onClick={() => {
                onPatch({
                  cityName: c.name,
                  regionLabel: c.displayLabel,
                  latitude: c.latitude,
                  longitude: c.longitude,
                });
                setCityResults([]);
                setCityQuery("");
              }}
            >
              <strong>{c.displayLabel}</strong>
              <span>
                {c.latitude.toFixed(3)}, {c.longitude.toFixed(3)}
              </span>
            </button>
          ))}
        </div>
      )}

      <SettingRow title="Tytuł nagłówka" description="Np. POGODA">
        <input
          className="st-input"
          value={weather.headerTitle}
          onChange={(e) => onPatch({ headerTitle: e.target.value })}
        />
      </SettingRow>

      <SettingRow title="Etykieta lokalizacji" description="Pokazywana po prawej stronie nagłówka">
        <input
          className="st-input"
          value={weather.regionLabel}
          onChange={(e) => onPatch({ regionLabel: e.target.value })}
        />
      </SettingRow>

      <SettingRow title="Jednostka temperatury" description="Stopnie Celsjusza lub Fahrenheita">
        <select
          className="st-select"
          value={weather.unit}
          onChange={(e) => onPatch({ unit: e.target.value as "C" | "F" })}
        >
          <option value="C">Celsjusz (°C)</option>
          <option value="F">Fahrenheit (°F)</option>
        </select>
      </SettingRow>

      <SettingRow title="Jednostka wiatru" description="Prędkość wiatru">
        <select
          className="st-select"
          value={weather.windUnit}
          onChange={(e) => onPatch({ windUnit: e.target.value as "kmh" | "mph" | "ms" })}
        >
          <option value="kmh">km/h</option>
          <option value="ms">m/s</option>
          <option value="mph">mph</option>
        </select>
      </SettingRow>

      <SettingRow title="Pokaż szczegóły" description="Odczuwalna, wilgotność, wiatr">
        <Toggle checked={weather.showDetails} onChange={(v) => onPatch({ showDetails: v })} />
      </SettingRow>
    </>
  );
};
