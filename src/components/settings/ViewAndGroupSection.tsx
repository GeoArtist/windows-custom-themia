import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  CloudSun,
  ExternalLink,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { addGroupToView } from "../../domain/configMutations";
import { AppConfig, GroupConfig, ViewConfig } from "../../types/config";
import { SettingRow, Stepper, Toggle } from "./Controls";

interface ViewSectionProps {
  config: AppConfig;
  view: ViewConfig;
  onChange: (next: AppConfig) => void;
  onSelectGroup: (viewId: string, groupId: string) => void;
  onSelectStandalone: (viewId: string, widgetId: string) => void;
  onOpenAddStandalone: (viewId: string) => void;
  onDeleteView: (viewId: string) => void;
}

export const ViewSection: React.FC<ViewSectionProps> = ({
  config,
  view,
  onChange,
  onSelectGroup,
  onSelectStandalone,
  onOpenAddStandalone,
  onDeleteView,
}) => {
  const updateView = (patch: Partial<ViewConfig>) => {
    onChange({
      ...config,
      views: config.views.map((v) => (v.id === view.id ? { ...v, ...patch } : v)),
    });
  };

  const handleAddGroup = () => {
    const newGroupId = `group-${Date.now().toString(36)}`;
    onChange(addGroupToView(config, view.id, newGroupId, 1));
    onSelectGroup(view.id, newGroupId);
  };

  return (
    <div className="st-section">
      <div className="st-group-heading">WIDOK</div>

      <SettingRow title="Nazwa" description="Nazwa wyświetlana dla tego widoku">
        <input
          className="st-input"
          value={view.name}
          onChange={(e) => updateView({ name: e.target.value })}
        />
      </SettingRow>

      <SettingRow title="Ikona" description="Ikona pokazywana w drzewie i przełączniku widoków">
        <select
          className="st-select"
          value={view.icon}
          onChange={(e) => updateView({ icon: e.target.value })}
        >
          <option value="home">Home (Dom)</option>
          <option value="trending-up">Giełda / Wykres</option>
          <option value="layers">Warstwy</option>
          <option value="grid">Siatka</option>
        </select>
      </SettingRow>

      <div className="st-group-heading">GRUPY W TYM WIDOKU</div>

      <div className="st-list">
        {view.groups.map((grp) => (
          <div key={grp.id} className="st-list__item">
            <div className="st-list__left">
              <strong>{grp.title}</strong>
              <span className="st-list__sub">
                {grp.widgets.length} widżetów · {grp.columns} kol. · {Math.round(grp.width)} px
              </span>
            </div>
            <button
              type="button"
              className="st-icon-btn"
              title="Edytuj grupę"
              onClick={() => onSelectGroup(view.id, grp.id)}
            >
              <ExternalLink size={14} />
            </button>
          </div>
        ))}
      </div>

      <button type="button" className="st-add-dashed" onClick={handleAddGroup}>
        <Plus size={14} /> Dodaj grupę
      </button>

      <div className="st-group-heading">WIDŻETY BEZ GRUPY W TYM WIDOKU</div>

      <div className="st-list">
        {(view.standaloneWidgets ?? []).map((sw) => (
          <div key={sw.widget.id} className="st-list__item">
            <div className="st-list__left">
              <strong>{sw.widget.name}</strong>
              <span className="st-list__sub">
                {Math.round(sw.width)}×{sw.height ? Math.round(sw.height) : "auto"} px · (
                {Math.round(sw.x)}, {Math.round(sw.y)})
              </span>
            </div>
            <button
              type="button"
              className="st-icon-btn"
              title="Konfiguruj widżet"
              onClick={() => onSelectStandalone(view.id, sw.widget.id)}
            >
              <ExternalLink size={14} />
            </button>
          </div>
        ))}
      </div>

      <button type="button" className="st-add-dashed" onClick={() => onOpenAddStandalone(view.id)}>
        <Plus size={14} /> Dodaj widżet (bez grupy)
      </button>

      {config.views.length > 1 && (
        <div style={{ marginTop: 24 }}>
          <button
            type="button"
            className="st-btn st-btn--danger"
            onClick={() => onDeleteView(view.id)}
          >
            <Trash2 size={13} /> Usuń ten widok
          </button>
        </div>
      )}
    </div>
  );
};

interface GroupSectionProps {
  config: AppConfig;
  view: ViewConfig;
  group: GroupConfig;
  onChange: (next: AppConfig) => void;
  onSelectWidget: (viewId: string, groupId: string, widgetId: string) => void;
  onOpenAddWidget: (viewId: string, groupId: string) => void;
  onDeleteGroup: (viewId: string, groupId: string) => void;
}

export const GroupSection: React.FC<GroupSectionProps> = ({
  config,
  view,
  group,
  onChange,
  onSelectWidget,
  onOpenAddWidget,
  onDeleteGroup,
}) => {
  const updateGroup = (patch: Partial<GroupConfig>) => {
    onChange({
      ...config,
      views: config.views.map((v) =>
        v.id === view.id
          ? {
              ...v,
              groups: v.groups.map((g) => (g.id === group.id ? { ...g, ...patch } : g)),
            }
          : v,
      ),
    });
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= group.widgets.length) return;
    const copy = [...group.widgets];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    updateGroup({ widgets: copy });
  };

  const removeWidget = (widgetId: string) => {
    updateGroup({ widgets: group.widgets.filter((w) => w.id !== widgetId) });
  };

  const renderWidgetIcon = (kind: string) => {
    if (kind === "clock") return <Clock size={14} />;
    if (kind === "weather") return <CloudSun size={14} />;
    return <TrendingUp size={14} />;
  };

  return (
    <div className="st-section">
      <div className="st-group-heading">TŁO</div>

      <SettingRow
        title="Przezroczyste"
        description="Usuń tło kontenera grupy, tak aby widoczne były tylko karty widżetów"
      >
        <Toggle checked={group.transparentBg} onChange={(v) => updateGroup({ transparentBg: v })} />
      </SettingRow>

      <div className="st-group-heading">NAGŁÓWEK</div>

      <SettingRow title="Tytuł" description="Pokazywany w nagłówku grupy">
        <input
          className="st-input"
          value={group.title}
          onChange={(e) => updateGroup({ title: e.target.value })}
        />
      </SettingRow>

      <SettingRow title="Ikona" description="Pokazywana obok tytułu grupy">
        <select
          className="st-select"
          value={group.icon}
          onChange={(e) => updateGroup({ icon: e.target.value })}
        >
          <option value="folder">Folder</option>
          <option value="trending-up">Wykres / Giełda</option>
          <option value="layers">Warstwy</option>
        </select>
      </SettingRow>

      <SettingRow
        title="Pozycja nagłówka"
        description="Przy której krawędzi jest pasek nagłówka grupy"
      >
        <select
          className="st-select"
          value={group.headerPosition}
          onChange={(e) =>
            updateGroup({
              headerPosition: e.target.value as GroupConfig["headerPosition"],
            })
          }
        >
          <option value="top">Góra</option>
          <option value="bottom">Dół</option>
          <option value="hidden">Ukryty</option>
        </select>
      </SettingRow>

      <div className="st-group-heading">WYGLĄD I POZYCJA</div>

      <SettingRow title="Obramowanie" description="Pokaż lub ukryj obramowanie grupy">
        <select
          className="st-select"
          value={group.borderMode}
          onChange={(e) => updateGroup({ borderMode: e.target.value as GroupConfig["borderMode"] })}
        >
          <option value="hidden">Ukryte</option>
          <option value="visible">Widoczne</option>
        </select>
      </SettingRow>

      <SettingRow title="Kolumny" description="Liczba kolumn siatki w tej grupie">
        <Stepper
          value={group.columns}
          min={1}
          max={4}
          step={1}
          onChange={(v) => updateGroup({ columns: v })}
        />
      </SettingRow>

      <SettingRow title="Szerokość grupy" description="Szerokość okna grupy w pikselach">
        <Stepper
          value={Math.round(group.width)}
          min={220}
          max={2000}
          step={20}
          unit="px"
          onChange={(v) => updateGroup({ width: v })}
        />
      </SettingRow>

      <SettingRow
        title="Wysokość grupy"
        description="0 = automatyczna wysokość, lub wpisz własną (możesz też rozciągać dolną krawędzią w trybie edycji)"
      >
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Stepper
            value={Math.round(group.height ?? 0)}
            min={0}
            max={2000}
            step={20}
            unit="px"
            onChange={(v) => updateGroup({ height: v > 0 ? Math.max(140, v) : undefined })}
          />
          {group.height && (
            <button
              type="button"
              className="st-btn st-btn--ghost"
              onClick={() => updateGroup({ height: undefined })}
            >
              Auto
            </button>
          )}
        </div>
      </SettingRow>

      <SettingRow
        title="Pozycja X / Y"
        description="Współrzędne względem lewego górnego rogu monitora"
      >
        <div style={{ display: "flex", gap: 8 }}>
          <Stepper
            value={Math.round(group.x)}
            min={0}
            max={4000}
            step={10}
            unit="X"
            onChange={(v) => updateGroup({ x: v })}
          />
          <Stepper
            value={Math.round(group.y)}
            min={0}
            max={2500}
            step={10}
            unit="Y"
            onChange={(v) => updateGroup({ y: v })}
          />
        </div>
      </SettingRow>

      <div className="st-group-heading">WIDŻETY W TYM OBSZARZE</div>

      <div className="st-list">
        {group.widgets.map((w, idx) => (
          <div key={w.id} className="st-list__item">
            <div className="st-list__left">
              {renderWidgetIcon(w.kind)}
              <span>{w.name}</span>
              {w.kind === "market" && w.market && (
                <span className="st-list__sub">{w.market.symbol}</span>
              )}
            </div>
            <div className="st-list__actions">
              <button
                type="button"
                className="st-icon-btn"
                title="Przesuń w górę"
                disabled={idx === 0}
                onClick={() => moveWidget(idx, -1)}
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="st-icon-btn"
                title="Przesuń w dół"
                disabled={idx === group.widgets.length - 1}
                onClick={() => moveWidget(idx, 1)}
              >
                <ArrowDown size={13} />
              </button>
              <button
                type="button"
                className="st-icon-btn"
                title="Konfiguruj widżet"
                onClick={() => onSelectWidget(view.id, group.id, w.id)}
              >
                <ExternalLink size={13} />
              </button>
              <button
                type="button"
                className="st-icon-btn st-icon-btn--danger"
                title="Usuń widżet"
                onClick={() => removeWidget(w.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="st-add-dashed"
        onClick={() => onOpenAddWidget(view.id, group.id)}
      >
        <Plus size={14} /> Dodaj widżet
      </button>

      {view.groups.length > 1 && (
        <div style={{ marginTop: 22 }}>
          <button
            type="button"
            className="st-btn st-btn--danger"
            onClick={() => onDeleteGroup(view.id, group.id)}
          >
            <Trash2 size={13} /> Usuń tę grupę
          </button>
        </div>
      )}
    </div>
  );
};
