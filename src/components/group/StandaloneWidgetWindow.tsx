import React, { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  DEFAULT_CARD_HEIGHT,
  DEFAULT_CARD_WIDTH,
  MAX_STANDALONE_HEIGHT,
  MAX_STANDALONE_WIDTH,
  MIN_STANDALONE_HEIGHT,
  MIN_STANDALONE_WIDTH,
} from "../../domain/constants";
import { ResizeDir } from "../../domain/layout";
import { useAppConfig } from "../../hooks/useAppConfig";
import { beginPointerResize } from "../../hooks/usePointerResize";
import { useWindowAutoSize } from "../../hooks/useWindowAutoSize";
import { tauriBackend } from "../../services/backend";
import { hexToRgba, resolveWidgetStyle } from "../../utils/styleVars";
import { WidgetRenderer } from "../widgets/WidgetRenderer";
import { ResizeHandles } from "./ResizeHandles";

interface StandaloneWidgetWindowProps {
  monitorId: string;
  viewId: string;
  widgetId: string;
}

export const StandaloneWidgetWindow: React.FC<StandaloneWidgetWindowProps> = ({
  monitorId,
  viewId,
  widgetId,
}) => {
  const { config } = useAppConfig();
  const innerRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<{
    x: number;
    y: number;
    width: number;
    height?: number;
  } | null>(null);

  const display = config?.displays[monitorId];
  const view = config?.views.find((v) => v.id === viewId);
  const sw = view?.standaloneWidgets?.find((s) => s.widget.id === widgetId);
  const scale = Math.max(0.5, Math.min(2.0, (display?.widgetScale ?? 100) / 100));

  const effectiveWidth = liveRect?.width ?? sw?.width ?? DEFAULT_CARD_WIDTH;
  const effectiveHeight = liveRect ? liveRect.height : sw?.height;
  const hasCustomH = effectiveHeight !== undefined && effectiveHeight !== null;
  const editModeFlag = config?.general.editMode ?? false;

  useWindowAutoSize({
    ref: innerRef,
    enabled: Boolean(sw) && !liveRect,
    onMeasure: (el) => {
      const unscaledH = effectiveHeight
        ? Math.max(effectiveHeight, MIN_STANDALONE_HEIGHT)
        : el.scrollHeight || el.offsetHeight;
      tauriBackend
        .invoke("resize_standalone_window", {
          monitorId,
          viewId,
          widgetId,
          width: Math.ceil(effectiveWidth * scale),
          height: Math.ceil(unscaledH * scale + 2),
        })
        .catch(() => {});
    },
    deps: [effectiveWidth, effectiveHeight, scale, monitorId, viewId, widgetId, sw?.widget.kind],
  });

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let timer: number | undefined;
    let lastHoverCheck = 0;

    const unlistenPromise = getCurrentWindow().onMoved(() => {
      if (liveRect) return;

      if (editModeFlag) {
        const now = performance.now();
        if (now - lastHoverCheck > 55) {
          lastHoverCheck = now;
          tauriBackend
            .invoke("check_standalone_drop_hover", { monitorId, viewId, widgetId })
            .catch(() => {});
        }
      }

      window.clearTimeout(timer);
      const tryCommit = () => {
        tauriBackend
          .invoke<boolean>("save_standalone_position", { monitorId, viewId, widgetId })
          .then((committed) => {
            if (!committed) {
              if (editModeFlag) {
                tauriBackend
                  .invoke("check_standalone_drop_hover", { monitorId, viewId, widgetId })
                  .catch(() => {});
              }
              timer = window.setTimeout(tryCommit, 90);
            }
          })
          .catch(() => {});
      };
      timer = window.setTimeout(tryCommit, 140);
    });

    return () => {
      window.clearTimeout(timer);
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [monitorId, viewId, widgetId, liveRect, editModeFlag]);

  if (!config || !sw) return null;

  const editMode = config.general.editMode;
  const resolved = resolveWidgetStyle(config.style, sw.widget.styleOverride);

  const openSettings = () => {
    tauriBackend
      .invoke("open_settings", { section: `standalone:${viewId}:${widgetId}` })
      .catch(() => {});
  };

  const startDrag = async (e: React.MouseEvent) => {
    if (!editMode || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button") || (e.target as HTMLElement).closest(".rh")) {
      return;
    }
    e.preventDefault();
    try {
      await getCurrentWindow().startDragging();
    } catch {
      // Ignore outside Tauri
    }
  };

  const startResize = (dir: ResizeDir) => (e: React.MouseEvent) => {
    const startH =
      sw.height ??
      (innerRef.current?.scrollHeight || innerRef.current?.offsetHeight || DEFAULT_CARD_HEIGHT);

    beginPointerResize(dir, e, {
      enabled: editMode,
      scale,
      startRect: { x: sw.x, y: sw.y, width: sw.width, height: startH },
      initialHeight: sw.height,
      bounds: {
        minWidth: MIN_STANDALONE_WIDTH,
        maxWidth: MAX_STANDALONE_WIDTH,
        minHeight: MIN_STANDALONE_HEIGHT,
        maxHeight: MAX_STANDALONE_HEIGHT,
        adjustOrigin: true,
      },
      onMove: (rect, nextHeight) => {
        setLiveRect({ x: rect.x, y: rect.y, width: rect.width, height: nextHeight });
        tauriBackend
          .invoke("set_standalone_window_rect", {
            monitorId,
            viewId,
            widgetId,
            x: rect.x,
            y: rect.y,
            width: Math.ceil(rect.width * scale),
            height: Math.ceil((nextHeight ?? startH) * scale + 2),
          })
          .catch(() => {});
      },
      onCommit: (rect, nextHeight) => {
        setLiveRect(null);
        tauriBackend
          .invoke("update_standalone_rect", {
            viewId,
            widgetId,
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: nextHeight ?? null,
          })
          .catch(() => {});
      },
    });
  };

  return (
    <div
      ref={innerRef}
      className={`standalone-window ${editMode ? "standalone-window--edit" : ""} ${
        hasCustomH ? "standalone-window--custom-h" : ""
      }`}
      style={{
        ["--accent" as string]: config.style.accentColor,
        ["--accent-soft" as string]: hexToRgba(config.style.accentColor, 18),
        ["--accent-glow" as string]: hexToRgba(config.style.accentColor, 42),
        width: `${effectiveWidth}px`,
        height: hasCustomH ? `${effectiveHeight}px` : undefined,
        minHeight: !hasCustomH ? `${DEFAULT_CARD_HEIGHT}px` : undefined,
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top left",
        outline: editMode ? `1px dashed ${config.style.accentColor}` : undefined,
        outlineOffset: "-1px",
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        openSettings();
      }}
    >
      <WidgetRenderer
        widget={sw.widget}
        style={resolved}
        editMode={editMode}
        onOpenSettings={openSettings}
      />

      {editMode && (
        <>
          <div
            className="group-drag-overlay"
            data-tauri-drag-region=""
            onMouseDown={startDrag}
            title="Przeciągnij w dowolne miejsce (lub upuść na grupę, aby dodać do grupy)"
          >
            {liveRect && (
              <span className="standalone-size-pill">
                {liveRect.width}×{liveRect.height ?? "auto"}
              </span>
            )}
          </div>
          <ResizeHandles
            variant="group"
            onStart={startResize}
            onCornerDoubleClick={() => {
              tauriBackend
                .invoke("update_standalone_rect", {
                  viewId,
                  widgetId,
                  x: sw.x,
                  y: sw.y,
                  width: DEFAULT_CARD_WIDTH,
                  height: null,
                })
                .catch(() => {});
            }}
            cornerDoubleClickTitle="dwuklik = domyślny rozmiar widżetu"
          />
        </>
      )}
    </div>
  );
};
