import React, { useMemo } from "react";
import { Check, Folder, Home } from "lucide-react";
import { DARK_THEME_PRESETS } from "../../defaults/presets";
import { applyStylePatch, selectCustomStyle } from "../../domain/configMutations";
import { AppConfig, StyleConfig } from "../../types/config";
import { hexToRgba, resolveWidgetStyle } from "../../utils/styleVars";
import { MarketWidget } from "../widgets/MarketWidget";
import { ColorField, SettingRow, Stepper } from "./Controls";

interface StyleSectionProps {
  config: AppConfig;
  fonts: string[];
  onChange: (next: AppConfig) => void;
}

export const StyleSection: React.FC<StyleSectionProps> = ({ config, fonts, onChange }) => {
  const style = config.style;

  const updateStyle = (patch: Partial<StyleConfig>, markCustom = true) => {
    onChange(applyStylePatch(config, patch, markCustom));
  };

  const handleSelectCustom = () => {
    onChange(selectCustomStyle(config));
  };

  const customThumb = style.preset === "custom" ? style : (style.customSnapshot ?? style);

  const previewResolved = useMemo(() => resolveWidgetStyle(style), [style]);

  const fontOptions = useMemo(() => {
    const set = new Set([
      "JetBrains Mono",
      "IBM Plex Mono",
      "Share Tech Mono",
      "Space Mono",
      style.fontFamily,
      ...fonts,
    ]);
    return Array.from(set).filter(Boolean);
  }, [fonts, style.fontFamily]);

  return (
    <div className="st-section">
      <div className="st-group-heading">WYGLĄD (TRYB CIEMNY)</div>

      <div className="st-block">
        <div className="st-row__title">Predefinicja</div>
        <div className="st-row__desc" style={{ marginBottom: 12 }}>
          Zastosuj gotowy ciemny motyw. Zmiana dowolnego parametru poniżej przełącza na Własny.
        </div>

        <div className="preset-grid">
          {DARK_THEME_PRESETS.map((preset) => {
            const active = style.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`preset-card ${active ? "preset-card--active" : ""}`}
                onClick={() => updateStyle(preset.style, false)}
              >
                {active && (
                  <span className="preset-card__check">
                    <Check size={11} />
                  </span>
                )}
                <div
                  className="preset-card__thumb"
                  style={{
                    backgroundColor: preset.previewBg,
                    borderColor: preset.previewBorder,
                  }}
                >
                  <div
                    className="preset-card__bar"
                    style={{ backgroundColor: preset.previewHeader }}
                  />
                  <div className="preset-card__lines">
                    <span className="preset-card__aa">Aa</span>
                    <div className="preset-card__bars">
                      <span style={{ backgroundColor: preset.previewAccent, width: "75%" }} />
                      <span style={{ backgroundColor: "#52525b", width: "55%" }} />
                    </div>
                  </div>
                </div>
                <div className="preset-card__label">{preset.name}</div>
              </button>
            );
          })}

          <button
            type="button"
            className={`preset-card ${style.preset === "custom" ? "preset-card--active" : ""}`}
            onClick={handleSelectCustom}
          >
            {style.preset === "custom" && (
              <span className="preset-card__check">
                <Check size={11} />
              </span>
            )}
            <div
              className="preset-card__thumb"
              style={{
                backgroundColor: customThumb.cardBgColor,
                borderColor: customThumb.accentColor,
              }}
            >
              <div
                className="preset-card__bar"
                style={{ backgroundColor: customThumb.headerBgColor }}
              />
              <div className="preset-card__lines">
                <span className="preset-card__aa">Aa</span>
                <div className="preset-card__bars">
                  <span style={{ backgroundColor: customThumb.accentColor, width: "75%" }} />
                  <span style={{ backgroundColor: "#52525b", width: "55%" }} />
                </div>
              </div>
            </div>
            <div className="preset-card__label">Własny</div>
          </button>
        </div>
      </div>

      {/* Live Preview Strip */}
      <div className="style-live-preview">
        <div className="style-live-preview__head">
          <div className="style-live-preview__label">PODGLĄD NA ŻYWO</div>
          <div className="style-live-preview__accent-demo">
            <span className="style-live-preview__grp">
              <Folder size={12} style={{ color: style.accentColor }} />
              <span>Group</span>
            </span>
            <span
              className="style-live-preview__pill"
              style={{
                borderColor: style.accentColor,
                backgroundColor: hexToRgba(style.accentColor, 20),
              }}
            >
              <Home size={11} style={{ color: style.accentColor }} />
              <span>Home</span>
            </span>
          </div>
        </div>
        <div style={{ maxWidth: 360 }}>
          <MarketWidget
            previewMode
            colSpan={1}
            style={previewResolved}
            settings={{
              symbol: "BTC-USD",
              displayTitle: "BITCOIN (BTC)",
              assetType: "crypto",
              provider: "auto",
              currencyLabel: "USD",
              range: "1d",
              decimals: 2,
              refreshSeconds: 60,
              showChart: true,
              showMarketStatus: false,
            }}
          />
        </div>
      </div>

      <SettingRow
        title="Kolor podstawowy"
        description="Kolor akcentu przycisków, zaznaczeń, ikon grup, aktywnego widoku i uchwytów edycji"
      >
        <ColorField
          value={style.accentColor}
          onChange={(v) => updateStyle({ accentColor: v })}
          onReset={() => updateStyle({ accentColor: "#22c55e" })}
        />
      </SettingRow>

      <SettingRow
        title="Czcionka"
        description="Krój pisma aplikacji i widżetów (w tym czcionki zainstalowane w Windows)"
      >
        <select
          className="st-select"
          value={style.fontFamily}
          onChange={(e) => updateStyle({ fontFamily: e.target.value })}
        >
          {fontOptions.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        title="Rozmiar czcionki"
        description="Skaluj rozmiar tekstu we wszystkich widżetach"
      >
        <Stepper
          value={style.fontSizePercent}
          min={75}
          max={160}
          step={5}
          unit="%"
          onChange={(v) => updateStyle({ fontSizePercent: v })}
        />
      </SettingRow>

      <div className="st-group-heading">WIDŻET</div>
      <div className="st-sub-heading">Treść</div>

      <SettingRow title="Tło" description="Kolor tła kart widżetów">
        <ColorField
          value={style.cardBgColor}
          onChange={(v) => updateStyle({ cardBgColor: v })}
          onReset={() => updateStyle({ cardBgColor: "#181818" })}
        />
      </SettingRow>

      <SettingRow title="Krycie" description="Krycie tła kart widżetów">
        <Stepper
          value={style.cardBgOpacity}
          min={15}
          max={100}
          step={1}
          unit="%"
          onChange={(v) => updateStyle({ cardBgOpacity: v })}
        />
      </SettingRow>

      <div className="st-sub-heading">Nagłówek</div>

      <SettingRow title="Tło" description="Kolor tła pasków nagłówków widżetów">
        <ColorField
          value={style.headerBgColor}
          onChange={(v) => updateStyle({ headerBgColor: v })}
          onReset={() => updateStyle({ headerBgColor: "#0c890c" })}
        />
      </SettingRow>

      <SettingRow title="Krycie" description="Krycie tła nagłówków">
        <Stepper
          value={style.headerBgOpacity}
          min={15}
          max={100}
          step={1}
          unit="%"
          onChange={(v) => updateStyle({ headerBgOpacity: v })}
        />
      </SettingRow>

      <SettingRow title="Kolor tekstu nagłówka" description="Kolor etykiety na pasku nagłówka">
        <ColorField
          value={style.headerTextColor}
          onChange={(v) => updateStyle({ headerTextColor: v })}
          onReset={() => updateStyle({ headerTextColor: "#f4f4f5" })}
        />
      </SettingRow>

      <div className="st-sub-heading">Obramowanie</div>

      <SettingRow title="Styl obramowania" description="Styl obramowania kart">
        <select
          className="st-select"
          value={style.borderStyle}
          onChange={(e) =>
            updateStyle({ borderStyle: e.target.value as StyleConfig["borderStyle"] })
          }
        >
          <option value="none">Brak</option>
          <option value="solid">Ciągłe</option>
          <option value="dashed">Kreskowane</option>
        </select>
      </SettingRow>

      <SettingRow title="Grubość obramowania" description="Grubość obramowania kart">
        <Stepper
          value={style.borderWidth}
          min={1}
          max={4}
          step={1}
          unit="px"
          onChange={(v) => updateStyle({ borderWidth: v })}
        />
      </SettingRow>

      <SettingRow title="Kolor obramowania" description="Kolor obramowania kart">
        <ColorField
          value={style.borderColor}
          onChange={(v) => updateStyle({ borderColor: v })}
          onReset={() => updateStyle({ borderColor: "#22c55e" })}
        />
      </SettingRow>

      <SettingRow title="Krycie obramowania" description="Przezroczystość obramowania kart">
        <Stepper
          value={style.borderOpacity}
          min={5}
          max={100}
          step={5}
          unit="%"
          onChange={(v) => updateStyle({ borderOpacity: v })}
        />
      </SettingRow>

      <div className="st-sub-heading">Kształt, odstępy i wykresy</div>

      <SettingRow title="Promień rogów" description="Zaokrąglenie rogów widżetu">
        <Stepper
          value={style.borderRadius}
          min={0}
          max={20}
          step={1}
          unit="px"
          onChange={(v) => updateStyle({ borderRadius: v })}
        />
      </SettingRow>

      <SettingRow title="Odstępy widżetów" description="Odstęp między widżetami na siatce">
        <Stepper
          value={style.widgetGap}
          min={0}
          max={24}
          step={1}
          unit="px"
          onChange={(v) => updateStyle({ widgetGap: v })}
        />
      </SettingRow>

      <SettingRow title="Kolor wzrostu (+)" description="Linia wykresu i badge dla zmian dodatnich">
        <ColorField
          value={style.positiveColor}
          onChange={(v) => updateStyle({ positiveColor: v })}
          onReset={() => updateStyle({ positiveColor: "#16c656" })}
        />
      </SettingRow>

      <SettingRow title="Kolor spadku (-)" description="Linia wykresu i badge dla zmian ujemnych">
        <ColorField
          value={style.negativeColor}
          onChange={(v) => updateStyle({ negativeColor: v })}
          onReset={() => updateStyle({ negativeColor: "#ef4444" })}
        />
      </SettingRow>
    </div>
  );
};
