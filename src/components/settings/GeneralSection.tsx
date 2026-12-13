import React, { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Download, Power, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { AppConfig } from "../../types/config";
import { SettingRow, Toggle } from "./Controls";

interface GeneralSectionProps {
  config: AppConfig;
  onChange: (next: AppConfig) => void;
}

export const GeneralSection: React.FC<GeneralSectionProps> = ({ config, onChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const updateGeneral = (patch: Partial<AppConfig["general"]>) => {
    onChange({
      ...config,
      general: { ...config.general, ...patch },
    });
  };

  const handleExport = async () => {
    try {
      const json = await invoke<string>("export_config_json");
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "custom-themia-config.json";
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("Wyeksportowano ustawienia do custom-themia-config.json");
    } catch (err) {
      setStatusMsg(`Błąd eksportu: ${String(err)}`);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await invoke<AppConfig>("import_config_json", { json: text });
      setStatusMsg("Zaimportowano konfigurację pomyślnie.");
    } catch (err) {
      setStatusMsg(`Błąd importu: ${String(err)}`);
    } finally {
      e.target.value = "";
    }
  };

  const handleReset = async () => {
    await invoke<AppConfig>("reset_config");
    setStatusMsg("Przywrócono domyślne ustawienia i układ widżetów.");
  };

  return (
    <div className="st-section">
      <div className="st-group-heading">OGÓLNE</div>

      <SettingRow
        title="Uruchamiaj przy starcie"
        description="Uruchamiaj automatycznie po zalogowaniu do Windows"
      >
        <Toggle
          checked={config.general.autostart}
          onChange={(v) => updateGeneral({ autostart: v })}
        />
      </SettingRow>

      <SettingRow
        title="Tryb przypięcia do pulpitu"
        description="Wybierz warstwę wyświetlania okien widżetów w systemie Windows"
      >
        <select
          className="st-select"
          value={config.general.pinMode}
          onChange={(e) =>
            updateGeneral({
              pinMode: e.target.value as AppConfig["general"]["pinMode"],
            })
          }
        >
          <option value="desktop">Na pulpicie (za oknami, widoczne przy Win+D)</option>
          <option value="normal">Normalne okna</option>
          <option value="always_on_top">Zawsze na wierzchu</option>
        </select>
      </SettingRow>

      <SettingRow
        title="Domyślny widok dla nowych ekranów"
        description="Który widok pokazuje nowo podłączony monitor"
      >
        <select
          className="st-select"
          value={config.general.defaultViewId}
          onChange={(e) => updateGeneral({ defaultViewId: e.target.value })}
        >
          {config.views.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </SettingRow>

      <SettingRow
        title="Widoczność widżetów"
        description="Szybko ukryj lub pokaż wszystkie widżety na wszystkich ekranach"
      >
        <Toggle
          checked={config.general.widgetsVisible}
          onChange={(v) => updateGeneral({ widgetsVisible: v })}
          onLabel="Widoczne"
          offLabel="Ukryte"
        />
      </SettingRow>

      <SettingRow
        title="Ogranicz efekty"
        description="Wyłącza dodatkowe animacje przejść dla jeszcze mniejszego zużycia zasobów"
      >
        <Toggle
          checked={config.general.reduceEffects}
          onChange={(v) => updateGeneral({ reduceEffects: v })}
        />
      </SettingRow>

      <div className="st-group-heading">DANE</div>

      <SettingRow
        title="Odśwież wszystkie dane"
        description="Wymuś natychmiastowe pobranie aktualnych kursów i pogody"
      >
        <button
          type="button"
          className="st-btn"
          onClick={() => {
            invoke("trigger_refresh_all").catch(() => {});
            setStatusMsg("Wysłano żądanie odświeżenia wszystkich widżetów.");
          }}
        >
          <RefreshCw size={13} /> Odśwież teraz
        </button>
      </SettingRow>

      <SettingRow
        title="Eksportuj ustawienia"
        description="Zapisz wszystkie widoki, grupy, widżety i style do pliku JSON"
      >
        <button type="button" className="st-btn" onClick={handleExport}>
          <Download size={13} /> Eksportuj
        </button>
      </SettingRow>

      <SettingRow
        title="Importuj ustawienia"
        description="Przywróć ustawienia z wcześniej wyeksportowanego pliku"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          style={{ display: "none" }}
          onChange={handleImportFile}
        />
        <button type="button" className="st-btn" onClick={() => fileInputRef.current?.click()}>
          <Upload size={13} /> Importuj
        </button>
      </SettingRow>

      <SettingRow
        title="Resetuj ustawienia"
        description="Przywróć domyślny układ (Zegar, Pogoda, BTC, ETH, USD/PLN, EUR/PLN, Gold, Silver, Akcje)"
      >
        <button type="button" className="st-btn st-btn--danger" onClick={handleReset}>
          <RotateCcw size={13} /> Resetuj
        </button>
      </SettingRow>

      {statusMsg && <div className="st-status-banner">{statusMsg}</div>}

      <div className="st-group-heading">APLIKACJA</div>

      <SettingRow
        title="Zamknij Custom Themia"
        description="Zamyka aplikację, ikonę w zasobniku oraz wszystkie widżety"
      >
        <button
          type="button"
          className="st-btn st-btn--danger"
          onClick={() => invoke("quit_app").catch(() => {})}
        >
          <Power size={13} /> Zamknij
        </button>
      </SettingRow>
    </div>
  );
};
