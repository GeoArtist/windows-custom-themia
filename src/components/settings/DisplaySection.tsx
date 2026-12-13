import React from "react";
import { AppConfig, DisplayConfig, MonitorInfo } from "../../types/config";
import { SettingRow, Stepper, Toggle } from "./Controls";

interface DisplaySectionProps {
  config: AppConfig;
  monitors: MonitorInfo[];
  selectedMonitorId: string;
  onSelectMonitor: (id: string) => void;
  onChange: (next: AppConfig) => void;
}

export const DisplaySection: React.FC<DisplaySectionProps> = ({
  config,
  monitors,
  selectedMonitorId,
  onSelectMonitor,
  onChange,
}) => {
  const monitor = monitors.find((m) => m.id === selectedMonitorId) || monitors[0];
  if (!monitor) {
    return <div className="st-section">Nie wykryto monitorów.</div>;
  }

  const disp: DisplayConfig = config.displays[monitor.id] ?? {
    enabled: monitor.isPrimary,
    viewId: config.general.defaultViewId,
    widgetScale: 100,
    showViewBar: false,
    viewBarPosition: "bottom-left",
    viewBarSize: "M",
    viewBarShowLabels: true,
  };

  const updateDisp = (patch: Partial<DisplayConfig>) => {
    onChange({
      ...config,
      displays: {
        ...config.displays,
        [monitor.id]: { ...disp, ...patch },
      },
    });
  };

  // Compute bounding box for visual multi-monitor layout map
  const minX = Math.min(...monitors.map((m) => m.x));
  const minY = Math.min(...monitors.map((m) => m.y));
  const maxX = Math.max(...monitors.map((m) => m.x + m.width));
  const maxY = Math.max(...monitors.map((m) => m.y + m.height));
  const totalW = Math.max(1, maxX - minX);
  const totalH = Math.max(1, maxY - minY);
  const mapScale = Math.min(480 / totalW, 140 / totalH);

  return (
    <div className="st-section">
      <div className="st-group-heading">{monitor.label.toUpperCase()}</div>

      {/* Visual multi-monitor map */}
      <div className="monitor-map">
        <div
          className="monitor-map__canvas"
          style={{
            width: Math.round(totalW * mapScale),
            height: Math.round(totalH * mapScale),
          }}
        >
          {monitors.map((m) => {
            const d = config.displays[m.id];
            const isSelected = m.id === monitor.id;
            const isEnabled = d?.enabled ?? m.isPrimary;
            return (
              <button
                key={m.id}
                type="button"
                className={`monitor-map__tile ${isSelected ? "monitor-map__tile--selected" : ""} ${
                  isEnabled ? "monitor-map__tile--enabled" : ""
                }`}
                style={{
                  left: Math.round((m.x - minX) * mapScale),
                  top: Math.round((m.y - minY) * mapScale),
                  width: Math.max(48, Math.round(m.width * mapScale) - 4),
                  height: Math.max(32, Math.round(m.height * mapScale) - 4),
                }}
                onClick={() => onSelectMonitor(m.id)}
              >
                <span className="monitor-map__num">{m.index + 1}</span>
                <span className="monitor-map__res">
                  {m.width}×{m.height}
                </span>
              </button>
            );
          })}
        </div>
        <div className="monitor-map__meta">
          Rozdzielczość:{" "}
          <strong>
            {monitor.width}×{monitor.height}
          </strong>{" "}
          · Skala DPI: <strong>{Math.round(monitor.scaleFactor * 100)}%</strong> · Pozycja:{" "}
          <strong>
            ({monitor.x}, {monitor.y})
          </strong>
        </div>
      </div>

      <SettingRow
        title="Pokaż widżety na tym ekranie"
        description="Włącz lub wyłącz renderowanie widżetów na tym wyświetlaczu"
      >
        <Toggle
          checked={disp.enabled}
          onChange={(v) => updateDisp({ enabled: v })}
          onLabel="Widoczne"
          offLabel="Ukryte"
        />
      </SettingRow>

      <SettingRow
        title="Widok"
        description="Który widok (zestaw grup i widżetów) pokazuje ten wyświetlacz"
      >
        <select
          className="st-select"
          value={disp.viewId}
          onChange={(e) => updateDisp({ viewId: e.target.value })}
        >
          {config.views.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow title="Skala widżetu" description="Rozmiar widżetów na tym wyświetlaczu">
        <Stepper
          value={disp.widgetScale}
          min={60}
          max={160}
          step={5}
          unit="%"
          onChange={(v) => updateDisp({ widgetScale: v })}
        />
      </SettingRow>

      <div className="st-group-heading">PASEK WIDOKÓW</div>

      <SettingRow
        title="Pokaż pasek widoków"
        description="Pływający przełącznik widoków na pulpicie tego wyświetlacza"
      >
        <Toggle
          checked={disp.showViewBar}
          onChange={(v) => updateDisp({ showViewBar: v })}
          onLabel="Widoczne"
          offLabel="Ukryte"
        />
      </SettingRow>

      <SettingRow title="Pozycja" description="Gdzie umieścić przełącznik widoków">
        <select
          className="st-select"
          value={disp.viewBarPosition}
          onChange={(e) =>
            updateDisp({
              viewBarPosition: e.target.value as DisplayConfig["viewBarPosition"],
            })
          }
        >
          <option value="bottom-left">Lewy dolny</option>
          <option value="bottom-right">Prawy dolny</option>
          <option value="top-left">Lewy górny</option>
          <option value="top-right">Prawy górny</option>
        </select>
      </SettingRow>

      <SettingRow title="Rozmiar" description="Rozmiar przycisków przełącznika">
        <div className="st-segmented">
          {(["M", "L", "XL"] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              className={`st-segmented__btn ${
                disp.viewBarSize === sz ? "st-segmented__btn--active" : ""
              }`}
              onClick={() => updateDisp({ viewBarSize: sz })}
            >
              {sz}
            </button>
          ))}
        </div>
      </SettingRow>

      <SettingRow title="Pokaż etykiety" description="Pokaż nazwy widoków obok ikon">
        <Toggle
          checked={disp.viewBarShowLabels}
          onChange={(v) => updateDisp({ viewBarShowLabels: v })}
          onLabel="Widoczne"
          offLabel="Ukryte"
        />
      </SettingRow>
    </div>
  );
};
