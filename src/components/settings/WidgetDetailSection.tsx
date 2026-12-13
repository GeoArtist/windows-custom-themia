import React, { useMemo } from "react";
import { Copy, RotateCcw, Trash2 } from "lucide-react";
import {
  deleteWidgetFromConfig,
  duplicateWidgetInConfig,
  moveWidgetInConfig,
} from "../../domain/configMutations";
import { DEFAULT_CARD_WIDTH } from "../../domain/constants";
import {
  AppConfig,
  GroupConfig,
  StandaloneWidget,
  ViewConfig,
  WidgetConfig,
  WidgetStyleOverride,
} from "../../types/config";
import { resolveWidgetStyle } from "../../utils/styleVars";
import { WidgetRenderer } from "../widgets/WidgetRenderer";
import { ColorField, SettingRow, Stepper, Toggle } from "./Controls";
import { ClockWidgetForm } from "./widget-forms/ClockWidgetForm";
import { MarketWidgetForm } from "./widget-forms/MarketWidgetForm";
import { WeatherWidgetForm } from "./widget-forms/WeatherWidgetForm";

interface WidgetDetailSectionProps {
  config: AppConfig;
  view: ViewConfig;
  group: GroupConfig | null;
  standalone: StandaloneWidget | null;
  widget: WidgetConfig;
  fonts: string[];
  onChange: (next: AppConfig) => void;
  onSelectLocation: (viewId: string, groupId: string | null, widgetId: string) => void;
  onDeleted: (viewId: string, groupId: string | null) => void;
}

export const WidgetDetailSection: React.FC<WidgetDetailSectionProps> = ({
  config,
  view,
  group,
  standalone,
  widget,
  fonts,
  onChange,
  onSelectLocation,
  onDeleted,
}) => {
  const updateWidget = (updater: (w: WidgetConfig) => WidgetConfig) => {
    onChange({
      ...config,
      views: config.views.map((v) => {
        if (v.id !== view.id) return v;
        if (group) {
          return {
            ...v,
            groups: v.groups.map((g) =>
              g.id === group.id
                ? { ...g, widgets: g.widgets.map((w) => (w.id === widget.id ? updater(w) : w)) }
                : g,
            ),
          };
        }
        return {
          ...v,
          standaloneWidgets: (v.standaloneWidgets ?? []).map((sw) =>
            sw.widget.id === widget.id ? { ...sw, widget: updater(sw.widget) } : sw,
          ),
        };
      }),
    });
  };

  const updateStandalone = (patch: Partial<StandaloneWidget>) => {
    if (!standalone) return;
    onChange({
      ...config,
      views: config.views.map((v) =>
        v.id === view.id
          ? {
              ...v,
              standaloneWidgets: (v.standaloneWidgets ?? []).map((sw) =>
                sw.widget.id === widget.id ? { ...sw, ...patch } : sw,
              ),
            }
          : v,
      ),
    });
  };

  const updateOverride = (patch: Partial<WidgetStyleOverride>) => {
    updateWidget((w) => ({
      ...w,
      styleOverride: { ...w.styleOverride, ...patch },
    }));
  };

  const handleMoveToTarget = (targetViewId: string, targetGroupId: string | null) => {
    const next = moveWidgetInConfig(
      config,
      view.id,
      group?.id ?? null,
      widget.id,
      targetViewId,
      targetGroupId,
    );
    if (!next) return;
    onChange(next);
    onSelectLocation(targetViewId, targetGroupId, widget.id);
  };

  const handleDuplicate = () => {
    const { config: next, clone } = duplicateWidgetInConfig(
      config,
      view.id,
      group?.id ?? null,
      widget,
      `w-${Date.now().toString(36)}`,
      standalone ?? undefined,
    );
    onChange(next);
    onSelectLocation(view.id, group?.id ?? null, clone.id);
  };

  const handleDelete = () => {
    onChange(deleteWidgetFromConfig(config, view.id, group?.id ?? null, widget.id));
    onDeleted(view.id, group?.id ?? null);
  };

  const resolvedPreview = useMemo(
    () => resolveWidgetStyle(config.style, widget.styleOverride),
    [config.style, widget.styleOverride],
  );

  const fontOptions = useMemo(() => {
    const set = new Set([
      "JetBrains Mono",
      "IBM Plex Mono",
      "Share Tech Mono",
      "Space Mono",
      ...fonts,
    ]);
    return Array.from(set).filter(Boolean);
  }, [fonts]);

  return (
    <div className="st-section">
      <div className="st-group-heading">
        WIDŻET — {widget.name.toUpperCase()}
        {standalone ? " (BEZ GRUPY)" : ""}
      </div>

      <div className="style-live-preview">
        <div className="style-live-preview__label">PODGLĄD WIDŻETU</div>
        <div style={{ maxWidth: DEFAULT_CARD_WIDTH }}>
          <WidgetRenderer widget={widget} style={resolvedPreview} previewMode />
        </div>
      </div>

      <div className="st-group-heading">PODSTAWOWE</div>

      <SettingRow title="Nazwa widżetu" description="Nazwa widoczna w drzewie ustawień">
        <input
          className="st-input"
          value={widget.name}
          onChange={(e) => updateWidget((w) => ({ ...w, name: e.target.value }))}
        />
      </SettingRow>

      {group && (
        <>
          <SettingRow
            title="Szerokość widżetu"
            description="Niezależna szerokość tej karty (zmiana rozmiaru grupy jej nie zmienia)"
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Stepper
                value={Math.round(widget.width ?? DEFAULT_CARD_WIDTH)}
                min={160}
                max={1400}
                step={10}
                unit="px"
                onChange={(v) => updateWidget((w) => ({ ...w, width: v }))}
              />
              {widget.width && (
                <button
                  type="button"
                  className="st-btn st-btn--ghost"
                  onClick={() => updateWidget((w) => ({ ...w, width: undefined }))}
                >
                  Domyślna
                </button>
              )}
            </div>
          </SettingRow>
          <SettingRow
            title="Wysokość widżetu"
            description="0 = domyślna (210 px), lub własna wysokość tej karty"
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Stepper
                value={Math.round(widget.height ?? 0)}
                min={0}
                max={1200}
                step={10}
                unit="px"
                onChange={(v) =>
                  updateWidget((w) => ({
                    ...w,
                    height: v > 0 ? Math.max(100, v) : undefined,
                  }))
                }
              />
              {widget.height && (
                <button
                  type="button"
                  className="st-btn st-btn--ghost"
                  onClick={() => updateWidget((w) => ({ ...w, height: undefined }))}
                >
                  Auto
                </button>
              )}
            </div>
          </SettingRow>
        </>
      )}

      {standalone && (
        <>
          <SettingRow
            title="Szerokość widżetu"
            description="Szerokość samodzielnego widżetu w pikselach"
          >
            <Stepper
              value={Math.round(standalone.width)}
              min={180}
              max={1600}
              step={10}
              unit="px"
              onChange={(v) => updateStandalone({ width: v })}
            />
          </SettingRow>
          <SettingRow
            title="Wysokość widżetu"
            description="0 = domyślna (210 px), lub własna wysokość"
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Stepper
                value={Math.round(standalone.height ?? 0)}
                min={0}
                max={1600}
                step={10}
                unit="px"
                onChange={(v) => updateStandalone({ height: v > 0 ? Math.max(100, v) : undefined })}
              />
              {standalone.height && (
                <button
                  type="button"
                  className="st-btn st-btn--ghost"
                  onClick={() => updateStandalone({ height: undefined })}
                >
                  Auto
                </button>
              )}
            </div>
          </SettingRow>
          <SettingRow title="Pozycja X / Y" description="Współrzędne na pulpicie">
            <div style={{ display: "flex", gap: 8 }}>
              <Stepper
                value={Math.round(standalone.x)}
                min={0}
                max={5000}
                step={10}
                unit="X"
                onChange={(v) => updateStandalone({ x: v })}
              />
              <Stepper
                value={Math.round(standalone.y)}
                min={0}
                max={3000}
                step={10}
                unit="Y"
                onChange={(v) => updateStandalone({ y: v })}
              />
            </div>
          </SettingRow>
        </>
      )}

      <SettingRow
        title="Widok / Grupa"
        description="Przenieś widżet do innej grupy, poza grupę (bezpośrednio w widoku) albo do innego widoku"
      >
        <select
          className="st-select"
          value={`${view.id}::${group?.id ?? "__standalone__"}`}
          onChange={(e) => {
            const parts = e.target.value.split("::");
            const tViewId = parts[0];
            const tGroupId = parts[1];
            if (tViewId) {
              handleMoveToTarget(
                tViewId,
                tGroupId === "__standalone__" ? null : (tGroupId ?? null),
              );
            }
          }}
        >
          {config.views.flatMap((v) => [
            <option key={`${v.id}::__standalone__`} value={`${v.id}::__standalone__`}>
              {v.name} (bez grupy)
            </option>,
            ...v.groups.map((g) => (
              <option key={`${v.id}::${g.id}`} value={`${v.id}::${g.id}`}>
                {v.name} / {g.title}
              </option>
            )),
          ])}
        </select>
      </SettingRow>

      {widget.kind === "clock" && widget.clock && (
        <ClockWidgetForm
          clock={widget.clock}
          onPatch={(patch) =>
            updateWidget((w) => (w.clock ? { ...w, clock: { ...w.clock, ...patch } } : w))
          }
        />
      )}

      {widget.kind === "weather" && widget.weather && (
        <WeatherWidgetForm
          weather={widget.weather}
          onPatch={(patch) =>
            updateWidget((w) => (w.weather ? { ...w, weather: { ...w.weather, ...patch } } : w))
          }
        />
      )}

      {widget.kind === "market" && widget.market && (
        <MarketWidgetForm
          market={widget.market}
          onPatchMarket={(patch, nextName) =>
            updateWidget((w) =>
              w.market
                ? {
                    ...w,
                    name: nextName ?? w.name,
                    market: { ...w.market, ...patch },
                  }
                : w,
            )
          }
        />
      )}

      <div className="st-group-heading">WŁASNY STYL WIDŻETU (NADPISANIA)</div>

      <SettingRow
        title="Pokaż pasek nagłówka"
        description="Włącz lub ukryj kolorowy pasek u góry tego widżetu"
      >
        <Toggle
          checked={widget.styleOverride.showHeader ?? true}
          onChange={(v) => updateOverride({ showHeader: v })}
          onLabel="Widoczny"
          offLabel="Ukryty"
        />
      </SettingRow>

      <SettingRow
        title="Kolor paska nagłówka"
        description="Własny kolor nagłówka tylko dla tej karty"
      >
        <ColorField
          value={widget.styleOverride.headerBgColor || config.style.headerBgColor}
          onChange={(v) => updateOverride({ headerBgColor: v })}
          onReset={() => updateOverride({ headerBgColor: undefined })}
        />
      </SettingRow>

      <SettingRow title="Kolor tła karty" description="Własny kolor tła tylko dla tego widżetu">
        <ColorField
          value={widget.styleOverride.cardBgColor || config.style.cardBgColor}
          onChange={(v) => updateOverride({ cardBgColor: v })}
          onReset={() => updateOverride({ cardBgColor: undefined })}
        />
      </SettingRow>

      <SettingRow title="Krycie tła karty" description="Własna przezroczystość tła">
        <Stepper
          value={widget.styleOverride.cardBgOpacity ?? config.style.cardBgOpacity}
          min={10}
          max={100}
          step={5}
          unit="%"
          onChange={(v) => updateOverride({ cardBgOpacity: v })}
        />
      </SettingRow>

      <SettingRow
        title="Czcionka widżetu"
        description="Pozostaw globalną lub wybierz inną dla tego widżetu"
      >
        <select
          className="st-select"
          value={widget.styleOverride.fontFamily ?? ""}
          onChange={(e) => updateOverride({ fontFamily: e.target.value || undefined })}
        >
          <option value="">Domyślna globalna ({config.style.fontFamily})</option>
          {fontOptions.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow title="Skala czcionki" description="Własny rozmiar tekstu (%)">
        <Stepper
          value={widget.styleOverride.fontSizePercent ?? config.style.fontSizePercent}
          min={75}
          max={160}
          step={5}
          unit="%"
          onChange={(v) => updateOverride({ fontSizePercent: v })}
        />
      </SettingRow>

      <SettingRow
        title="Resetuj nadpisania stylu"
        description="Przywróć globalny styl aplikacji dla tego widżetu"
      >
        <button
          type="button"
          className="st-btn"
          onClick={() =>
            updateWidget((w) => ({
              ...w,
              styleOverride: w.kind === "clock" ? { showHeader: false } : {},
            }))
          }
        >
          <RotateCcw size={13} /> Resetuj styl
        </button>
      </SettingRow>

      <div className="st-footer-actions">
        <button type="button" className="st-btn" onClick={handleDuplicate}>
          <Copy size={13} /> Duplikuj widżet
        </button>
        <button type="button" className="st-btn st-btn--danger" onClick={handleDelete}>
          <Trash2 size={13} /> Usuń widżet
        </button>
      </div>
    </div>
  );
};
