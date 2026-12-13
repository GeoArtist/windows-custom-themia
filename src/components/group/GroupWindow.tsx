import React, { useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Folder,
  GripHorizontal,
  GripVertical,
  Layers,
  RotateCcw,
  Settings,
  TrendingUp,
} from "lucide-react";
import {
  DEFAULT_CARD_HEIGHT,
  DEFAULT_CARD_WIDTH,
  DEFAULT_GROUP_WIDTH_2COL,
  MAX_GROUP_HEIGHT,
  MAX_GROUP_WIDTH,
  MAX_WIDGET_HEIGHT,
  MAX_WIDGET_WIDTH,
  MIN_GROUP_HEIGHT,
  MIN_GROUP_WIDTH,
  MIN_WIDGET_HEIGHT,
  MIN_WIDGET_WIDTH,
} from "../../domain/constants";
import { computeEffectiveColumns, computeFittedGroupWidth, ResizeDir } from "../../domain/layout";
import { useAppConfig } from "../../hooks/useAppConfig";
import { beginPointerResize } from "../../hooks/usePointerResize";
import { useWindowAutoSize } from "../../hooks/useWindowAutoSize";
import { tauriBackend } from "../../services/backend";
import { WidgetConfig } from "../../types/config";
import { hexToRgba, resolveWidgetStyle } from "../../utils/styleVars";
import { WidgetRenderer } from "../widgets/WidgetRenderer";
import { ResizeHandles } from "./ResizeHandles";
import { useWidgetDrag } from "./useWidgetDrag";

interface GroupWindowProps {
  monitorId: string;
  viewId: string;
  groupId: string;
}

function renderGroupIcon(icon: string) {
  switch (icon) {
    case "trending-up":
      return <TrendingUp size={13} />;
    case "layers":
      return <Layers size={13} />;
    default:
      return <Folder size={13} />;
  }
}

export const GroupWindow: React.FC<GroupWindowProps> = ({ monitorId, viewId, groupId }) => {
  const { config } = useAppConfig();
  const innerRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);

  const [liveGroupRect, setLiveGroupRect] = useState<{
    x: number;
    y: number;
    width: number;
    height?: number;
  } | null>(null);

  const [liveWidgetSizes, setLiveWidgetSizes] = useState<
    Record<string, { width: number; height?: number }>
  >({});

  const [isExternalDropHover, setIsExternalDropHover] = useState(false);

  useEffect(() => {
    const unlistenPromise = tauriBackend.listen<string | null>("group-drop-hover", (payload) => {
      setIsExternalDropHover(payload === groupId);
    });
    return () => {
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [groupId]);

  const display = config?.displays[monitorId];
  const view = config?.views.find((v) => v.id === viewId);
  const group = view?.groups.find((g) => g.id === groupId);
  const scale = Math.max(0.5, Math.min(2.0, (display?.widgetScale ?? 100) / 100));

  const effectiveWidth = liveGroupRect?.width ?? group?.width ?? DEFAULT_GROUP_WIDTH_2COL;
  const effectiveHeight = liveGroupRect ? liveGroupRect.height : group?.height;
  const widgetGap = config?.style.widgetGap ?? 8;
  const editMode = config?.general.editMode ?? false;

  const effectiveCols = useMemo(() => {
    if (!group) return 1;
    const widths = group.widgets.map(
      (w) => liveWidgetSizes[w.id]?.width ?? w.width ?? DEFAULT_CARD_WIDTH,
    );
    return computeEffectiveColumns(
      widths,
      group.columns,
      effectiveWidth,
      widgetGap,
      group.transparentBg,
    );
  }, [group, effectiveWidth, widgetGap, liveWidgetSizes]);

  useWindowAutoSize({
    ref: innerRef,
    enabled: Boolean(group) && !liveGroupRect,
    onMeasure: (el) => {
      if (!group) return;
      const unscaledH =
        !group.collapsed && effectiveHeight
          ? Math.max(effectiveHeight, MIN_GROUP_HEIGHT)
          : el.scrollHeight || el.offsetHeight;
      tauriBackend
        .invoke("resize_group_window", {
          monitorId,
          viewId,
          groupId,
          width: Math.ceil(effectiveWidth * scale),
          height: Math.ceil(unscaledH * scale + 2),
        })
        .catch(() => {});
    },
    deps: [
      effectiveWidth,
      effectiveHeight,
      effectiveCols,
      group?.collapsed,
      group?.widgets.length,
      widgetGap,
      config?.style.fontSizePercent,
      liveWidgetSizes,
      scale,
      monitorId,
      viewId,
      groupId,
    ],
  });

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let timer: number | undefined;
    const unlistenPromise = getCurrentWindow().onMoved(() => {
      if (liveGroupRect) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        tauriBackend.invoke("save_group_position", { monitorId, viewId, groupId }).catch(() => {});
      }, 220);
    });
    return () => {
      window.clearTimeout(timer);
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [monitorId, viewId, groupId, liveGroupRect]);

  const handleDetachWidget = (widgetId: string, clientX?: number, clientY?: number) => {
    tauriBackend
      .invoke("detach_widget_from_group", {
        monitorId,
        viewId,
        groupId,
        widgetId,
        clientX: clientX ?? null,
        clientY: clientY ?? null,
      })
      .catch(() => {});
  };

  const { activeDrag, dropIndicator, startWidgetDrag } = useWidgetDrag({
    flowRef,
    monitorId,
    viewId,
    groupId,
    view,
    editMode,
    onDetach: handleDetachWidget,
  });

  if (!config || !group) return null;

  const startDragWindow = async (e: React.MouseEvent) => {
    if (!editMode || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    try {
      await getCurrentWindow().startDragging();
    } catch {
      // Ignore outside Tauri
    }
  };

  const handleFitGroupToWidgets = () => {
    const widths = group.widgets.map((w) => w.width ?? DEFAULT_CARD_WIDTH);
    const fittedW = computeFittedGroupWidth(widths, group.columns, widgetGap, group.transparentBg);
    tauriBackend
      .invoke("update_group_rect", {
        viewId,
        groupId,
        x: group.x,
        y: group.y,
        width: fittedW,
        height: null,
      })
      .catch(() => {});
  };

  const handleResetWidgetSize = (widgetId: string) => {
    tauriBackend
      .invoke("update_group_widget_size", {
        viewId,
        groupId,
        widgetId,
        width: null,
        height: null,
      })
      .catch(() => {});
  };

  const startGroupResize = (dir: ResizeDir) => (e: React.MouseEvent) => {
    const startH =
      group.height ?? (innerRef.current?.scrollHeight || innerRef.current?.offsetHeight || 400);

    beginPointerResize(dir, e, {
      enabled: editMode,
      scale,
      startRect: { x: group.x, y: group.y, width: group.width, height: startH },
      initialHeight: group.height,
      bounds: {
        minWidth: MIN_GROUP_WIDTH,
        maxWidth: MAX_GROUP_WIDTH,
        minHeight: MIN_GROUP_HEIGHT,
        maxHeight: MAX_GROUP_HEIGHT,
        adjustOrigin: true,
      },
      onMove: (rect, nextHeight) => {
        setLiveGroupRect({ x: rect.x, y: rect.y, width: rect.width, height: nextHeight });
        tauriBackend
          .invoke("set_group_window_rect", {
            monitorId,
            viewId,
            groupId,
            x: rect.x,
            y: rect.y,
            width: Math.ceil(rect.width * scale),
            height: Math.ceil((nextHeight ?? startH) * scale + 2),
          })
          .catch(() => {});
      },
      onCommit: (rect, nextHeight) => {
        setLiveGroupRect(null);
        tauriBackend
          .invoke("update_group_rect", {
            viewId,
            groupId,
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: nextHeight ?? null,
          })
          .catch(() => {});
      },
    });
  };

  const startWidgetResize = (w: WidgetConfig, dir: ResizeDir) => (e: React.MouseEvent) => {
    const slotEl = (e.currentTarget as HTMLElement).closest(".widget-slot") as HTMLElement | null;
    const startW = w.width ?? slotEl?.offsetWidth ?? DEFAULT_CARD_WIDTH;
    const startH = w.height ?? slotEl?.offsetHeight ?? DEFAULT_CARD_HEIGHT;

    beginPointerResize(dir, e, {
      enabled: editMode,
      scale,
      startRect: { x: 0, y: 0, width: startW, height: startH },
      initialHeight: w.height,
      bounds: {
        minWidth: MIN_WIDGET_WIDTH,
        maxWidth: MAX_WIDGET_WIDTH,
        minHeight: MIN_WIDGET_HEIGHT,
        maxHeight: MAX_WIDGET_HEIGHT,
        adjustOrigin: false,
      },
      onMove: (rect, nextHeight) => {
        setLiveWidgetSizes((prev) => ({
          ...prev,
          [w.id]: { width: rect.width, height: nextHeight },
        }));
      },
      onCommit: (rect, nextHeight) => {
        setLiveWidgetSizes((prev) => {
          const copy = { ...prev };
          delete copy[w.id];
          return copy;
        });
        tauriBackend
          .invoke("update_group_widget_size", {
            viewId,
            groupId,
            widgetId: w.id,
            width: rect.width,
            height: nextHeight ?? null,
          })
          .catch(() => {});
      },
    });
  };

  const handleToggleCollapse = () => {
    tauriBackend.invoke("toggle_group_collapsed", { viewId, groupId }).catch(() => {});
  };

  const openSection = (section: string) => {
    tauriBackend.invoke("open_settings", { section }).catch(() => {});
  };

  const renderWidget = (w: WidgetConfig) => {
    const resolved = resolveWidgetStyle(config.style, w.styleOverride);
    const liveW = liveWidgetSizes[w.id];
    const cardW = liveW?.width ?? w.width ?? DEFAULT_CARD_WIDTH;
    const cardH = liveW ? liveW.height : w.height;
    const hasCustomH = cardH !== undefined && cardH !== null;

    const isDraggingThis = activeDrag?.widgetId === w.id;
    const isDropBefore =
      dropIndicator?.widgetId === w.id &&
      dropIndicator.position === "before" &&
      activeDrag?.widgetId !== w.id;
    const isDropAfter =
      dropIndicator?.widgetId === w.id &&
      dropIndicator.position === "after" &&
      activeDrag?.widgetId !== w.id;

    return (
      <div
        key={w.id}
        data-widget-id={w.id}
        data-widget-name={w.name}
        className={`widget-slot ${editMode ? "widget-slot--edit" : ""} ${
          hasCustomH ? "widget-slot--custom-h" : ""
        } ${isDraggingThis ? "widget-slot--dragging" : ""} ${
          isDropBefore ? "widget-slot--drop-before" : ""
        } ${isDropAfter ? "widget-slot--drop-after" : ""}`}
        style={{
          width: `${cardW}px`,
          height: hasCustomH ? `${cardH}px` : undefined,
          minHeight: !hasCustomH ? `${DEFAULT_CARD_HEIGHT}px` : undefined,
        }}
        onMouseDown={editMode ? startWidgetDrag(w) : undefined}
      >
        <WidgetRenderer
          widget={w}
          style={resolved}
          editMode={editMode}
          onOpenSettings={() => openSection(`widget:${viewId}:${groupId}:${w.id}`)}
        />

        {editMode && (
          <>
            <div className="widget-edit-controls">
              {liveW && (
                <span className="widget-size-tag">
                  {liveW.width}×{liveW.height ?? "auto"}
                </span>
              )}
              <span
                className="widget-edit-grip"
                title="Przeciągnij na/między widżety, aby wcisnąć i przesunąć resztę, lub poza grupę, aby odłączyć"
              >
                <GripVertical size={11} />
              </span>
              <button
                type="button"
                className="widget-edit-btn"
                title="Wyjmij poza grupę (osobny widżet w tym widoku)"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDetachWidget(w.id);
                }}
              >
                <ExternalLink size={11} />
              </button>
            </div>

            <ResizeHandles
              variant="widget"
              onStart={(dir) => startWidgetResize(w, dir)}
              onCornerDoubleClick={() => handleResetWidgetSize(w.id)}
              cornerDoubleClickTitle="dwuklik = domyślny rozmiar widżetu"
            />
          </>
        )}
      </div>
    );
  };

  const groupBg = group.transparentBg
    ? "transparent"
    : group.fillMode === "theme"
      ? hexToRgba(config.style.cardBgColor, Math.min(82, config.style.cardBgOpacity))
      : "transparent";

  const groupBorder =
    group.borderMode === "visible"
      ? `1px solid ${hexToRgba(config.style.borderColor, config.style.borderOpacity)}`
      : "1px solid transparent";

  const headerBar = group.headerPosition !== "hidden" && (
    <div
      className={`group-header ${editMode ? "group-header--draggable" : ""}`}
      data-tauri-drag-region={editMode ? "" : undefined}
      onMouseDown={startDragWindow}
      onDoubleClick={() => {
        if (!editMode) handleToggleCollapse();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        openSection(`group:${viewId}:${groupId}`);
      }}
      style={{
        fontFamily: `'${config.style.fontFamily}', 'JetBrains Mono', monospace`,
      }}
    >
      <div className="group-header__left">
        {editMode && <GripHorizontal size={13} className="group-header__grip" />}
        <span className="group-header__icon">{renderGroupIcon(group.icon)}</span>
        <span className="group-header__title">{group.title}</span>
        {editMode && (
          <span className="group-edit-badge">
            {liveGroupRect
              ? `${liveGroupRect.width}×${liveGroupRect.height ?? "auto"}`
              : "PRZESUŃ GRUPĘ"}
          </span>
        )}
      </div>
      <div className="group-header__actions">
        {editMode && (
          <button
            type="button"
            className="group-header__btn group-header__btn--revert"
            title="Przywróć układ sprzed rozpoczęcia edycji"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              tauriBackend.invoke("revert_edit_session").catch(() => {});
            }}
          >
            <RotateCcw size={12} />
          </button>
        )}
        <button
          type="button"
          className="group-header__btn group-header__btn--settings"
          title="Ustawienia grupy"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            openSection(`group:${viewId}:${groupId}`);
          }}
        >
          <Settings size={12} />
        </button>
        <button
          type="button"
          className="group-header__btn"
          title={group.collapsed ? "Rozwiń grupę" : "Zwiń grupę"}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleToggleCollapse();
          }}
        >
          {group.collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div
        ref={innerRef}
        className={`group-window ${editMode ? "group-window--edit" : ""} ${
          isExternalDropHover ? "group-window--drop-hover" : ""
        }`}
        style={{
          ["--accent" as string]: config.style.accentColor,
          ["--accent-soft" as string]: hexToRgba(config.style.accentColor, 18),
          ["--accent-glow" as string]: hexToRgba(config.style.accentColor, 42),
          width: `${effectiveWidth}px`,
          height: !group.collapsed && effectiveHeight ? `${effectiveHeight}px` : undefined,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
          backgroundColor: groupBg,
          border: groupBorder,
          outline: isExternalDropHover
            ? `2px solid ${config.style.accentColor}`
            : editMode
              ? `1px dashed ${config.style.accentColor}`
              : undefined,
          outlineOffset: isExternalDropHover ? "-2px" : "-1px",
          borderRadius: `${config.style.borderRadius}px`,
          padding: group.transparentBg ? "2px" : "8px",
        }}
      >
        {group.headerPosition === "top" && headerBar}

        {!group.collapsed && (
          <div
            ref={flowRef}
            className="group-flow"
            style={{
              gridTemplateColumns:
                group.widgets.length > 0 ? `repeat(${effectiveCols}, max-content)` : "1fr",
              gap: `${widgetGap}px`,
            }}
          >
            {group.widgets.length > 0 ? (
              group.widgets.map(renderWidget)
            ) : (
              <button
                type="button"
                className="group-empty-card"
                style={{
                  backgroundColor: hexToRgba(config.style.cardBgColor, 85),
                  borderRadius: `${config.style.borderRadius}px`,
                }}
                onClick={() => openSection(`group:${viewId}:${groupId}`)}
              >
                Pusta grupa — przeciągnij tu widżet lub kliknij, aby dodać
              </button>
            )}
          </div>
        )}

        {group.headerPosition === "bottom" && headerBar}

        {isExternalDropHover && (
          <div className="group-drop-overlay">
            <span className="group-drop-banner">
              UPUŚĆ TUTAJ, ABY DODAĆ DO GRUPY „{group.title}”
            </span>
          </div>
        )}

        {editMode && !group.collapsed && (
          <ResizeHandles
            variant="group"
            onStart={startGroupResize}
            onCornerDoubleClick={handleFitGroupToWidgets}
            cornerDoubleClickTitle="dwuklik = dopasuj rozmiar grupy do widżetów"
          />
        )}
      </div>

      {activeDrag && (
        <div
          className="widget-drag-ghost"
          style={{
            ["--accent" as string]: config.style.accentColor,
            left: `${Math.max(6, Math.min(window.innerWidth - 190, activeDrag.clientX + 14))}px`,
            top: `${Math.max(6, Math.min(window.innerHeight - 44, activeDrag.clientY + 14))}px`,
          }}
        >
          <span className="widget-drag-ghost__name">{activeDrag.name}</span>
          <span className="widget-drag-ghost__hint">
            {activeDrag.isOutside
              ? activeDrag.hoverGroupName
                ? `→ Dodaj do: ${activeDrag.hoverGroupName}`
                : "→ Upuść poza grupą"
              : dropIndicator
                ? dropIndicator.position === "before"
                  ? `← Wciśnij przed: ${dropIndicator.targetName}`
                  : `→ Wciśnij po: ${dropIndicator.targetName}`
                : "Przesuń nad inny widżet"}
          </span>
        </div>
      )}
    </>
  );
};
