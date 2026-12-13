import React, { useEffect, useState } from "react";
import {
  addGroupToView,
  addViewToConfig,
  addWidgetToView,
  deleteGroupFromView,
  deleteViewFromConfig,
  deleteWidgetFromConfig,
  moveGroupInConfig,
  moveWidgetInConfig,
} from "../../domain/configMutations";
import { useAppConfig } from "../../hooks/useAppConfig";
import { tauriBackend } from "../../services/backend";
import { MonitorInfo } from "../../types/config";
import { hexToRgba } from "../../utils/styleVars";
import { AddWidgetCatalog } from "./AddWidgetCatalog";
import { DisplaySection } from "./DisplaySection";
import { GeneralSection } from "./GeneralSection";
import { NavSelection, SettingsSidebar } from "./SettingsSidebar";
import { StyleSection } from "./StyleSection";
import { GroupSection, ViewSection } from "./ViewAndGroupSection";
import { WidgetDetailSection } from "./WidgetDetailSection";

function parseSectionString(raw: string | null): NavSelection | null {
  if (!raw) return null;
  if (raw === "general") return { kind: "general" };
  if (raw === "style") return { kind: "style" };
  const parts = raw.split(":");
  if (parts[0] === "display" && parts[1]) {
    return { kind: "display", monitorId: parts[1] };
  }
  if (parts[0] === "group" && parts[1] && parts[2]) {
    return { kind: "group", viewId: parts[1], groupId: parts[2] };
  }
  if (parts[0] === "widget" && parts[1] && parts[2] && parts[3]) {
    return { kind: "widget", viewId: parts[1], groupId: parts[2], widgetId: parts[3] };
  }
  if (parts[0] === "standalone" && parts[1] && parts[2]) {
    return { kind: "standalone", viewId: parts[1], widgetId: parts[2] };
  }
  return null;
}

export const SettingsWindow: React.FC<{ initialSection: string | null }> = ({ initialSection }) => {
  const { config, loading, saveConfig } = useAppConfig();
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [fonts, setFonts] = useState<string[]>([]);
  const [expandedViews, setExpandedViews] = useState<Record<string, boolean>>({
    home: true,
  });
  const [nav, setNav] = useState<NavSelection>(
    () => parseSectionString(initialSection) ?? { kind: "style" },
  );

  useEffect(() => {
    tauriBackend
      .invoke<MonitorInfo[]>("get_monitors")
      .then(setMonitors)
      .catch(() => {});
    tauriBackend
      .invoke<string[]>("get_installed_fonts")
      .then(setFonts)
      .catch(() => {});

    const unlistenPromise = tauriBackend.listen<string>("settings-navigate", (payload) => {
      const parsed = parseSectionString(payload);
      if (parsed) {
        setNav(parsed);
        if (parsed.kind === "group" || parsed.kind === "widget" || parsed.kind === "standalone") {
          setExpandedViews((prev) => ({ ...prev, [parsed.viewId]: true }));
        }
      }
    });

    return () => {
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, []);

  if (loading || !config) {
    return <div className="settings-loading">Ładowanie ustawień...</div>;
  }

  const rootStyle: React.CSSProperties = {
    fontFamily: `'${config.style.fontFamily}', 'JetBrains Mono', monospace`,
    ["--accent" as string]: config.style.accentColor,
    ["--accent-soft" as string]: hexToRgba(config.style.accentColor, 16),
  };

  if (nav.kind === "add-widget") {
    return (
      <div className="settings-root" style={rootStyle}>
        <AddWidgetCatalog
          config={config}
          initialViewId={nav.viewId}
          initialGroupId={nav.groupId}
          onBack={() =>
            nav.groupId
              ? setNav({ kind: "group", viewId: nav.viewId, groupId: nav.groupId })
              : setNav({ kind: "view", viewId: nav.viewId })
          }
          onAddWidget={(viewId, groupId, widget) => {
            saveConfig(addWidgetToView(config, viewId, groupId, widget));
            setExpandedViews((prev) => ({ ...prev, [viewId]: true }));
            setNav(
              groupId
                ? { kind: "widget", viewId, groupId, widgetId: widget.id }
                : { kind: "standalone", viewId, widgetId: widget.id },
            );
          }}
        />
      </div>
    );
  }

  const defaultView = config.views[0];

  const handleMoveWidget = (
    srcViewId: string,
    srcGroupId: string | null,
    widgetId: string,
    dstViewId: string,
    dstGroupId: string | null,
    beforeWidgetId?: string,
  ) => {
    const next = moveWidgetInConfig(
      config,
      srcViewId,
      srcGroupId,
      widgetId,
      dstViewId,
      dstGroupId,
      beforeWidgetId,
    );
    if (!next) return;
    saveConfig(next);
    setExpandedViews((prev) => ({ ...prev, [dstViewId]: true }));
    setNav(
      dstGroupId
        ? { kind: "widget", viewId: dstViewId, groupId: dstGroupId, widgetId }
        : { kind: "standalone", viewId: dstViewId, widgetId },
    );
  };

  const handleMoveGroup = (
    srcViewId: string,
    groupId: string,
    dstViewId: string,
    beforeGroupId?: string,
  ) => {
    const next = moveGroupInConfig(config, srcViewId, groupId, dstViewId, beforeGroupId);
    if (!next) return;
    saveConfig(next);
    setExpandedViews((prev) => ({ ...prev, [dstViewId]: true }));
    setNav({ kind: "group", viewId: dstViewId, groupId });
  };

  const handleAddView = () => {
    const newId = `view-${Date.now().toString(36)}`;
    saveConfig(addViewToConfig(config, newId));
    setExpandedViews((prev) => ({ ...prev, [newId]: true }));
    setNav({ kind: "view", viewId: newId });
  };

  const handleDeleteView = (viewId: string) => {
    const next = deleteViewFromConfig(config, viewId);
    if (!next) return;
    saveConfig(next);
    const fallbackId = next.views[0]?.id;
    if (fallbackId) setNav({ kind: "view", viewId: fallbackId });
  };

  const handleQuickAddGroup = (viewId: string) => {
    const newGrpId = `grp-${Date.now().toString(36)}`;
    saveConfig(addGroupToView(config, viewId, newGrpId, 2));
    setExpandedViews((prev) => ({ ...prev, [viewId]: true }));
    setNav({ kind: "group", viewId, groupId: newGrpId });
  };

  const handleDeleteGroup = (viewId: string, groupId: string) => {
    saveConfig(deleteGroupFromView(config, viewId, groupId));
    setNav({ kind: "view", viewId });
  };

  const handleQuickDeleteWidget = (viewId: string, groupId: string | null, widgetId: string) => {
    saveConfig(deleteWidgetFromConfig(config, viewId, groupId, widgetId));
    if (
      (nav.kind === "widget" && nav.widgetId === widgetId) ||
      (nav.kind === "standalone" && nav.widgetId === widgetId)
    ) {
      setNav(groupId ? { kind: "group", viewId, groupId } : { kind: "view", viewId });
    }
  };

  const renderContent = () => {
    if (nav.kind === "general") {
      return <GeneralSection config={config} onChange={saveConfig} />;
    }
    if (nav.kind === "style") {
      return <StyleSection config={config} fonts={fonts} onChange={saveConfig} />;
    }
    if (nav.kind === "display") {
      return (
        <DisplaySection
          config={config}
          monitors={monitors}
          selectedMonitorId={nav.monitorId}
          onSelectMonitor={(id) => setNav({ kind: "display", monitorId: id })}
          onChange={saveConfig}
        />
      );
    }
    if (nav.kind === "view") {
      const view = config.views.find((v) => v.id === nav.viewId) ?? defaultView;
      if (!view) return null;
      return (
        <ViewSection
          config={config}
          view={view}
          onChange={saveConfig}
          onSelectGroup={(viewId, groupId) => setNav({ kind: "group", viewId, groupId })}
          onSelectStandalone={(viewId, widgetId) =>
            setNav({ kind: "standalone", viewId, widgetId })
          }
          onOpenAddStandalone={(viewId) => setNav({ kind: "add-widget", viewId, groupId: null })}
          onDeleteView={handleDeleteView}
        />
      );
    }
    if (nav.kind === "group") {
      const view = config.views.find((v) => v.id === nav.viewId);
      const group = view?.groups.find((g) => g.id === nav.groupId);
      if (!view || !group) return null;
      return (
        <GroupSection
          config={config}
          view={view}
          group={group}
          onChange={saveConfig}
          onSelectWidget={(vId, gId, wId) =>
            setNav({ kind: "widget", viewId: vId, groupId: gId, widgetId: wId })
          }
          onOpenAddWidget={(vId, gId) => setNav({ kind: "add-widget", viewId: vId, groupId: gId })}
          onDeleteGroup={handleDeleteGroup}
        />
      );
    }
    if (nav.kind === "widget") {
      const view = config.views.find((v) => v.id === nav.viewId);
      const group = view?.groups.find((g) => g.id === nav.groupId);
      const widget = group?.widgets.find((w) => w.id === nav.widgetId);
      if (!view || !group || !widget) return null;
      return (
        <WidgetDetailSection
          config={config}
          view={view}
          group={group}
          standalone={null}
          widget={widget}
          fonts={fonts}
          onChange={saveConfig}
          onSelectLocation={(vId, gId, wId) =>
            setNav(
              gId
                ? { kind: "widget", viewId: vId, groupId: gId, widgetId: wId }
                : { kind: "standalone", viewId: vId, widgetId: wId },
            )
          }
          onDeleted={(vId, gId) =>
            setNav(
              gId ? { kind: "group", viewId: vId, groupId: gId } : { kind: "view", viewId: vId },
            )
          }
        />
      );
    }
    if (nav.kind === "standalone") {
      const view = config.views.find((v) => v.id === nav.viewId);
      const sw = (view?.standaloneWidgets ?? []).find((s) => s.widget.id === nav.widgetId);
      if (!view || !sw) return null;
      return (
        <WidgetDetailSection
          config={config}
          view={view}
          group={null}
          standalone={sw}
          widget={sw.widget}
          fonts={fonts}
          onChange={saveConfig}
          onSelectLocation={(vId, gId, wId) =>
            setNav(
              gId
                ? { kind: "widget", viewId: vId, groupId: gId, widgetId: wId }
                : { kind: "standalone", viewId: vId, widgetId: wId },
            )
          }
          onDeleted={(vId) => setNav({ kind: "view", viewId: vId })}
        />
      );
    }
    return null;
  };

  return (
    <div className="settings-root" style={rootStyle}>
      <SettingsSidebar
        config={config}
        monitors={monitors}
        nav={nav}
        expandedViews={expandedViews}
        onSelectNav={setNav}
        onToggleViewExpanded={(viewId, currentlyOpen) =>
          setExpandedViews((prev) => ({ ...prev, [viewId]: !currentlyOpen }))
        }
        onMoveWidget={handleMoveWidget}
        onMoveGroup={handleMoveGroup}
        onQuickAddGroup={handleQuickAddGroup}
        onDeleteGroup={handleDeleteGroup}
        onQuickDeleteWidget={handleQuickDeleteWidget}
        onAddView={handleAddView}
        onToggleEditMode={() =>
          saveConfig({
            ...config,
            general: { ...config.general, editMode: !config.general.editMode },
          })
        }
        onRevertEdit={() => {
          tauriBackend.invoke("revert_edit_session").catch(() => {});
        }}
      />
      <main className="settings-content">{renderContent()}</main>
    </div>
  );
};
