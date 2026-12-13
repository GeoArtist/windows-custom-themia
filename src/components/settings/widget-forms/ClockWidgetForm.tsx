import React from "react";
import { ClockSettings } from "../../../types/config";
import { SettingRow, Toggle } from "../Controls";

interface ClockWidgetFormProps {
  clock: ClockSettings;
  onPatch: (patch: Partial<ClockSettings>) => void;
}

export const ClockWidgetForm: React.FC<ClockWidgetFormProps> = ({ clock, onPatch }) => (
  <>
    <div className="st-group-heading">PARAMETRY ZEGARA</div>

    <SettingRow title="Tytuł nagłówka" description="Widoczny jeśli pasek nagłówka jest włączony">
      <input
        className="st-input"
        value={clock.headerTitle}
        onChange={(e) => onPatch({ headerTitle: e.target.value })}
      />
    </SettingRow>

    <SettingRow title="Format 24-godzinny" description="Wyłącz dla formatu AM/PM">
      <Toggle checked={clock.use24h} onChange={(v) => onPatch({ use24h: v })} />
    </SettingRow>

    <SettingRow title="Pokaż sekundy" description="Wyświetlaj HH:MM:SS zamiast HH:MM">
      <Toggle checked={clock.showSeconds} onChange={(v) => onPatch({ showSeconds: v })} />
    </SettingRow>

    <SettingRow title="Pokaż datę" description="Wyświetlaj dzień tygodnia i datę pod godziną">
      <Toggle checked={clock.showDate} onChange={(v) => onPatch({ showDate: v })} />
    </SettingRow>

    <SettingRow title="Język daty" description="Formatowanie nazwy dnia tygodnia i miesiąca">
      <select
        className="st-select"
        value={clock.dateLocale}
        onChange={(e) => onPatch({ dateLocale: e.target.value })}
      >
        <option value="en-US">Angielski (Saturday, December 12)</option>
        <option value="pl-PL">Polski (Sobota, 12 grudnia)</option>
      </select>
    </SettingRow>

    <SettingRow title="Strefa czasowa" description="Lokalna lub dowolna strefa IANA">
      <select
        className="st-select"
        value={clock.timezone}
        onChange={(e) => onPatch({ timezone: e.target.value })}
      >
        <option value="local">Czas lokalny systemu</option>
        <option value="Europe/Warsaw">Europe/Warsaw</option>
        <option value="UTC">UTC</option>
        <option value="Europe/London">Europe/London</option>
        <option value="America/New_York">America/New_York (NYSE)</option>
        <option value="Asia/Tokyo">Asia/Tokyo</option>
      </select>
    </SettingRow>
  </>
);
