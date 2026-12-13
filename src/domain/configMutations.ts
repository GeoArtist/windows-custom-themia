import {
  AppConfig,
  GroupConfig,
  StandaloneWidget,
  StyleConfig,
  StyleSnapshot,
  ViewConfig,
  WidgetConfig,
} from "../types/config";
import {
  DEFAULT_CARD_WIDTH,
  DEFAULT_GROUP_WIDTH_1COL,
  DEFAULT_GROUP_WIDTH_2COL,
} from "./constants";

function extractStyleSnapshot(style: StyleConfig): StyleSnapshot {
  const { preset: _preset, customSnapshot: _snap, ...rest } = style;
  return rest;
}

function mapView(
  views: readonly ViewConfig[],
  viewId: string,
  updater: (view: ViewConfig) => ViewConfig,
): ViewConfig[] {
  return views.map((v) => (v.id === viewId ? updater(v) : v));
}

function appendWidgetToView(
  view: ViewConfig,
  groupId: string | null,
  widget: WidgetConfig,
  standaloneRect?: { x: number; y: number; width: number; height?: number },
): ViewConfig {
  if (groupId) {
    return {
      ...view,
      groups: view.groups.map((g) =>
        g.id === groupId ? { ...g, widgets: [...g.widgets, widget] } : g,
      ),
    };
  }
  const existing = view.standaloneWidgets ?? [];
  const offset = existing.length * 24;
  const sw: StandaloneWidget = {
    x: standaloneRect ? Math.round(standaloneRect.x) : 60 + offset,
    y: standaloneRect ? Math.round(standaloneRect.y) : 60 + offset,
    width: standaloneRect?.width ?? widget.width ?? DEFAULT_CARD_WIDTH,
    height: standaloneRect?.height ?? widget.height,
    widget,
  };
  return { ...view, standaloneWidgets: [...existing, sw] };
}

function removeWidgetFromView(
  view: ViewConfig,
  groupId: string | null,
  widgetId: string,
): ViewConfig {
  if (groupId) {
    return {
      ...view,
      groups: view.groups.map((g) =>
        g.id === groupId ? { ...g, widgets: g.widgets.filter((w) => w.id !== widgetId) } : g,
      ),
    };
  }
  return {
    ...view,
    standaloneWidgets: (view.standaloneWidgets ?? []).filter((s) => s.widget.id !== widgetId),
  };
}

export function applyStylePatch(
  config: AppConfig,
  patch: Partial<StyleConfig>,
  markCustom: boolean,
): AppConfig {
  const style = config.style;
  if (markCustom) {
    const merged: StyleConfig = { ...style, ...patch, preset: "custom" };
    return {
      ...config,
      style: { ...merged, customSnapshot: extractStyleSnapshot(merged) },
    };
  }

  const preservedSnapshot =
    style.preset === "custom"
      ? extractStyleSnapshot(style)
      : (style.customSnapshot ?? extractStyleSnapshot(style));

  return {
    ...config,
    style: {
      ...style,
      ...patch,
      preset: patch.preset ?? style.preset,
      customSnapshot: preservedSnapshot,
    },
  };
}

export function selectCustomStyle(config: AppConfig): AppConfig {
  const style = config.style;
  const saved = style.customSnapshot ?? extractStyleSnapshot(style);
  return {
    ...config,
    style: { ...style, ...saved, preset: "custom", customSnapshot: saved },
  };
}

export function addWidgetToView(
  config: AppConfig,
  viewId: string,
  groupId: string | null,
  widget: WidgetConfig,
): AppConfig {
  return {
    ...config,
    views: mapView(config.views, viewId, (v) => appendWidgetToView(v, groupId, widget)),
  };
}

export function moveWidgetInConfig(
  config: AppConfig,
  srcViewId: string,
  srcGroupId: string | null,
  widgetId: string,
  dstViewId: string,
  dstGroupId: string | null,
  beforeWidgetId?: string,
): AppConfig | null {
  const srcView = config.views.find((v) => v.id === srcViewId);
  if (!srcView) return null;

  let widget: WidgetConfig | undefined;
  let sourceX = 80;
  let sourceY = 80;
  let sourceW = DEFAULT_CARD_WIDTH;
  let sourceH: number | undefined;

  if (srcGroupId) {
    const srcGroup = srcView.groups.find((g) => g.id === srcGroupId);
    widget = srcGroup?.widgets.find((w) => w.id === widgetId);
    if (srcGroup) {
      sourceX = srcGroup.x + srcGroup.width + 16;
      sourceY = srcGroup.y;
      sourceW = Math.round(widget?.width ?? DEFAULT_CARD_WIDTH);
      sourceH = widget?.height;
    }
  } else {
    const sw = (srcView.standaloneWidgets ?? []).find((s) => s.widget.id === widgetId);
    if (sw) {
      widget = sw.widget;
      sourceX = sw.x;
      sourceY = sw.y;
      sourceW = sw.width;
      sourceH = sw.height;
    }
  }

  if (!widget) return null;
  if (
    srcViewId === dstViewId &&
    srcGroupId === dstGroupId &&
    (beforeWidgetId === widgetId || dstGroupId === null)
  ) {
    return null;
  }

  const afterRemove = mapView(config.views, srcViewId, (v) =>
    removeWidgetFromView(v, srcGroupId, widgetId),
  );

  const movedWidget: WidgetConfig = { ...widget, colSpan: 1 };

  const nextViews = mapView(afterRemove, dstViewId, (v) => {
    if (dstGroupId === null) {
      const offset = srcGroupId ? (v.standaloneWidgets ?? []).length * 24 : 0;
      return appendWidgetToView(v, null, movedWidget, {
        x: sourceX + offset,
        y: sourceY + offset,
        width: sourceW,
        height: sourceH,
      });
    }
    return {
      ...v,
      groups: v.groups.map((g) => {
        if (g.id !== dstGroupId) return g;
        const list = [...g.widgets];
        if (beforeWidgetId) {
          const idx = list.findIndex((w) => w.id === beforeWidgetId);
          if (idx >= 0) {
            list.splice(idx, 0, movedWidget);
            return { ...g, widgets: list };
          }
        }
        list.push(movedWidget);
        return { ...g, widgets: list };
      }),
    };
  });

  return { ...config, views: nextViews };
}

export function deleteWidgetFromConfig(
  config: AppConfig,
  viewId: string,
  groupId: string | null,
  widgetId: string,
): AppConfig {
  return {
    ...config,
    views: mapView(config.views, viewId, (v) => removeWidgetFromView(v, groupId, widgetId)),
  };
}

export function duplicateWidgetInConfig(
  config: AppConfig,
  viewId: string,
  groupId: string | null,
  widget: WidgetConfig,
  cloneId: string,
  standalone?: StandaloneWidget,
): { config: AppConfig; clone: WidgetConfig } {
  const clone: WidgetConfig = {
    ...(JSON.parse(JSON.stringify(widget)) as WidgetConfig),
    id: cloneId,
    name: `${widget.name} (kopia)`,
  };

  const next: AppConfig = {
    ...config,
    views: mapView(config.views, viewId, (v) =>
      appendWidgetToView(
        v,
        groupId,
        clone,
        groupId
          ? undefined
          : {
              x: (standalone?.x ?? 60) + 28,
              y: (standalone?.y ?? 60) + 28,
              width: standalone?.width ?? DEFAULT_CARD_WIDTH,
              height: standalone?.height,
            },
      ),
    ),
  };

  return { config: next, clone };
}

export function addGroupToView(
  config: AppConfig,
  viewId: string,
  newGroupId: string,
  columns: 1 | 2 = 2,
): AppConfig {
  return {
    ...config,
    views: mapView(config.views, viewId, (v) => {
      const newGroup: GroupConfig = {
        id: newGroupId,
        title: `Grupa ${v.groups.length + 1}`,
        icon: "folder",
        headerPosition: "top",
        transparentBg: true,
        borderMode: "hidden",
        fillMode: "theme",
        collapsed: false,
        x: 60 + v.groups.length * 40,
        y: 60 + v.groups.length * 30,
        width: columns === 2 ? DEFAULT_GROUP_WIDTH_2COL : DEFAULT_GROUP_WIDTH_1COL,
        columns,
        widgets: [],
      };
      return { ...v, groups: [...v.groups, newGroup] };
    }),
  };
}

export function deleteGroupFromView(config: AppConfig, viewId: string, groupId: string): AppConfig {
  return {
    ...config,
    views: mapView(config.views, viewId, (v) => ({
      ...v,
      groups: v.groups.filter((g) => g.id !== groupId),
    })),
  };
}

export function addViewToConfig(config: AppConfig, newViewId: string): AppConfig {
  const newView: ViewConfig = {
    id: newViewId,
    name: `Widok ${config.views.length + 1}`,
    icon: "layers",
    groups: [],
    standaloneWidgets: [],
  };
  return { ...config, views: [...config.views, newView] };
}

export function moveGroupInConfig(
  config: AppConfig,
  srcViewId: string,
  groupId: string,
  dstViewId: string,
  beforeGroupId?: string,
): AppConfig | null {
  const srcView = config.views.find((v) => v.id === srcViewId);
  const group = srcView?.groups.find((g) => g.id === groupId);
  if (!group) return null;
  if (srcViewId === dstViewId && (!beforeGroupId || beforeGroupId === groupId)) {
    return null;
  }

  const afterRemove = mapView(config.views, srcViewId, (v) => ({
    ...v,
    groups: v.groups.filter((g) => g.id !== groupId),
  }));

  const nextViews = mapView(afterRemove, dstViewId, (v) => {
    const list = [...v.groups];
    if (beforeGroupId) {
      const idx = list.findIndex((g) => g.id === beforeGroupId);
      if (idx >= 0) {
        list.splice(idx, 0, group);
        return { ...v, groups: list };
      }
    }
    list.push(group);
    return { ...v, groups: list };
  });

  return { ...config, views: nextViews };
}

export function deleteViewFromConfig(config: AppConfig, viewId: string): AppConfig | null {
  if (config.views.length <= 1) return null;
  const remaining = config.views.filter((v) => v.id !== viewId);
  const fallbackId = remaining[0]?.id;
  if (!fallbackId) return null;

  const updatedDisplays = { ...config.displays };
  for (const key of Object.keys(updatedDisplays)) {
    const disp = updatedDisplays[key];
    if (disp && disp.viewId === viewId) {
      updatedDisplays[key] = { ...disp, viewId: fallbackId };
    }
  }

  return {
    ...config,
    general: {
      ...config.general,
      defaultViewId:
        config.general.defaultViewId === viewId ? fallbackId : config.general.defaultViewId,
    },
    displays: updatedDisplays,
    views: remaining,
  };
}
