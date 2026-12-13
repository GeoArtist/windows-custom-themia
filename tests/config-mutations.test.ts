import { describe, expect, it } from "vite-plus/test";
import {
  addGroupToView,
  addViewToConfig,
  addWidgetToView,
  applyStylePatch,
  deleteGroupFromView,
  deleteViewFromConfig,
  deleteWidgetFromConfig,
  duplicateWidgetInConfig,
  moveGroupInConfig,
  moveWidgetInConfig,
  selectCustomStyle,
} from "../src/domain/configMutations";
import { AppConfig, WidgetConfig } from "../src/types/config";

function makeWidget(id: string, name: string): WidgetConfig {
  return {
    id,
    kind: "clock",
    name,
    colSpan: 1,
    styleOverride: { showHeader: false },
    clock: {
      showSeconds: true,
      use24h: true,
      showDate: true,
      dateLocale: "en-US",
      timezone: "local",
      headerTitle: "ZEGAR",
    },
  };
}

function makeConfig(): AppConfig {
  return {
    version: 5,
    general: {
      language: "pl",
      autostart: false,
      defaultViewId: "home",
      pinMode: "desktop",
      editMode: false,
      widgetsVisible: true,
      reduceEffects: false,
    },
    style: {
      preset: "custom",
      accentColor: "#22c55e",
      uiScale: 100,
      fontFamily: "JetBrains Mono",
      fontSizePercent: 110,
      cardBgColor: "#181818",
      cardBgOpacity: 97,
      headerBgColor: "#0c890c",
      headerBgOpacity: 97,
      headerTextColor: "#f4f4f5",
      borderStyle: "none",
      borderWidth: 1,
      borderColor: "#22c55e",
      borderOpacity: 45,
      borderRadius: 0,
      widgetGap: 8,
      positiveColor: "#16c656",
      negativeColor: "#ef4444",
      textColor: "#ececec",
      mutedTextColor: "#8e939a",
    },
    displays: {
      "monitor-0": {
        enabled: true,
        viewId: "home",
        widgetScale: 100,
        showViewBar: true,
        viewBarPosition: "bottom-left",
        viewBarSize: "M",
        viewBarShowLabels: true,
      },
    },
    views: [
      {
        id: "home",
        name: "Home",
        icon: "home",
        groups: [
          {
            id: "g1",
            title: "Group 1",
            icon: "folder",
            headerPosition: "top",
            transparentBg: true,
            borderMode: "hidden",
            fillMode: "theme",
            collapsed: false,
            x: 36,
            y: 36,
            width: 736,
            columns: 2,
            widgets: [makeWidget("w1", "Clock 1"), makeWidget("w2", "Clock 2")],
          },
        ],
        standaloneWidgets: [],
      },
    ],
  };
}

describe("configMutations", () => {
  it("preserves customSnapshot when switching to preset and restores it on selectCustomStyle", () => {
    const base = makeConfig();
    const customized = applyStylePatch(base, { accentColor: "#ff9900" }, true);
    expect(customized.style.preset).toBe("custom");
    expect(customized.style.customSnapshot?.accentColor).toBe("#ff9900");

    const switched = applyStylePatch(
      customized,
      { preset: "glass", accentColor: "#2dd4bf" },
      false,
    );
    expect(switched.style.preset).toBe("glass");
    expect(switched.style.accentColor).toBe("#2dd4bf");
    expect(switched.style.customSnapshot?.accentColor).toBe("#ff9900");

    const restored = selectCustomStyle(switched);
    expect(restored.style.preset).toBe("custom");
    expect(restored.style.accentColor).toBe("#ff9900");
  });

  it("adds, moves (group <-> standalone), duplicates, and deletes widgets cleanly", () => {
    let cfg = makeConfig();
    cfg = addWidgetToView(cfg, "home", null, makeWidget("ws1", "Standalone"));
    expect(cfg.views[0]?.standaloneWidgets?.length).toBe(1);
    expect(cfg.views[0]?.standaloneWidgets?.[0]?.width).toBe(360);

    // Move standalone widget into g1 before w2
    const movedIn = moveWidgetInConfig(cfg, "home", null, "ws1", "home", "g1", "w2");
    expect(movedIn).not.toBeNull();
    expect(movedIn!.views[0]?.groups[0]?.widgets.map((w) => w.id)).toEqual(["w1", "ws1", "w2"]);
    expect(movedIn!.views[0]?.standaloneWidgets?.length).toBe(0);

    // Move widget out of g1 to standalone
    const movedOut = moveWidgetInConfig(movedIn!, "home", "g1", "w1", "home", null);
    expect(movedOut!.views[0]?.groups[0]?.widgets.map((w) => w.id)).toEqual(["ws1", "w2"]);
    expect(movedOut!.views[0]?.standaloneWidgets?.[0]?.widget.id).toBe("w1");

    // Duplicate & delete
    const { config: duped, clone } = duplicateWidgetInConfig(
      movedOut!,
      "home",
      "g1",
      movedOut!.views[0]!.groups[0]!.widgets[0]!,
      "ws1-copy",
    );
    expect(clone.id).toBe("ws1-copy");
    expect(duped.views[0]?.groups[0]?.widgets.length).toBe(3);

    const deleted = deleteWidgetFromConfig(duped, "home", "g1", "ws1-copy");
    expect(deleted.views[0]?.groups[0]?.widgets.length).toBe(2);
  });

  it("adds, moves, and deletes groups and views safely", () => {
    let cfg = makeConfig();
    cfg = addViewToConfig(cfg, "v2");
    cfg = addGroupToView(cfg, "v2", "g2", 1);
    expect(cfg.views.length).toBe(2);
    expect(cfg.views[1]?.groups[0]?.width).toBe(368);

    const movedGrp = moveGroupInConfig(cfg, "v2", "g2", "home", "g1");
    expect(movedGrp!.views[0]?.groups.map((g) => g.id)).toEqual(["g2", "g1"]);

    const withoutGrp = deleteGroupFromView(movedGrp!, "home", "g2");
    expect(withoutGrp.views[0]?.groups.map((g) => g.id)).toEqual(["g1"]);

    // Deleting active view falls back display and defaultViewId cleanly
    const afterDeleteHome = deleteViewFromConfig(withoutGrp, "home");
    expect(afterDeleteHome).not.toBeNull();
    expect(afterDeleteHome!.general.defaultViewId).toBe("v2");
    expect(afterDeleteHome!.displays["monitor-0"]?.viewId).toBe("v2");

    // Cannot delete the last remaining view
    expect(deleteViewFromConfig(afterDeleteHome!, "v2")).toBeNull();
  });
});
