import React from "react";
import { GroupWindow } from "./components/group/GroupWindow";
import { StandaloneWidgetWindow } from "./components/group/StandaloneWidgetWindow";
import { ViewBarWindow } from "./components/group/ViewBarWindow";
import { SettingsWindow } from "./components/settings/SettingsWindow";
import { DemoDesktopStage } from "./demo/DemoDesktopStage";

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const winType = params.get("window") || "settings";

  if (winType === "demo-desktop") {
    return <DemoDesktopStage />;
  }

  if (winType === "group") {
    const monitorId = params.get("monitorId") || "monitor-0";
    const viewId = params.get("viewId") || "home";
    const groupId = params.get("groupId") || "group-main";
    return <GroupWindow monitorId={monitorId} viewId={viewId} groupId={groupId} />;
  }

  if (winType === "widget") {
    const monitorId = params.get("monitorId") || "monitor-0";
    const viewId = params.get("viewId") || "home";
    const widgetId = params.get("widgetId") || "";
    return <StandaloneWidgetWindow monitorId={monitorId} viewId={viewId} widgetId={widgetId} />;
  }

  if (winType === "viewbar") {
    const monitorId = params.get("monitorId") || "monitor-0";
    return <ViewBarWindow monitorId={monitorId} />;
  }

  return <SettingsWindow initialSection={params.get("section")} />;
};
