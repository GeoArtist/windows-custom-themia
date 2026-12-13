import React, { RefObject, useState } from "react";
import { computeSlotDropTarget, DropTarget, SlotBounds } from "../../domain/layout";
import { tauriBackend } from "../../services/backend";
import { ViewConfig, WidgetConfig } from "../../types/config";

interface ActiveWidgetDrag {
  widgetId: string;
  name: string;
  clientX: number;
  clientY: number;
  isOutside: boolean;
  hoverGroupName: string | null;
}

interface UseWidgetDragOptions {
  flowRef: RefObject<HTMLDivElement | null>;
  monitorId: string;
  viewId: string;
  groupId: string;
  view: ViewConfig | undefined;
  editMode: boolean;
  onDetach: (widgetId: string, clientX?: number, clientY?: number) => void;
}

function readSlotBounds(container: HTMLElement | null): SlotBounds[] {
  if (!container) return [];
  const slots = Array.from(container.querySelectorAll<HTMLElement>(".widget-slot[data-widget-id]"));
  return slots
    .map((slot) => {
      const id = slot.dataset.widgetId;
      if (!id) return null;
      const r = slot.getBoundingClientRect();
      return {
        id,
        name: slot.dataset.widgetName || id,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      };
    })
    .filter((item): item is SlotBounds => item !== null);
}

/**
 * Pure pointer/mouse drag controller for widgets inside a GroupWindow.
 * Replaces WebView2 OLE HTML5 drag so cursor stays "grabbing" (never not-allowed)
 * and squeezing between/onto widgets works reliably across rows and across groups.
 */
export function useWidgetDrag({
  flowRef,
  monitorId,
  viewId,
  groupId,
  view,
  editMode,
  onDetach,
}: UseWidgetDragOptions) {
  const [activeDrag, setActiveDrag] = useState<ActiveWidgetDrag | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropTarget | null>(null);

  const startWidgetDrag = (w: WidgetConfig) => (e: React.MouseEvent) => {
    if (!editMode || e.button !== 0) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest("button") || targetEl.closest(".rh")) return;

    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let lastDrop: DropTarget | null = null;
    let lastOutside = false;
    let lastHoverCheck = 0;
    let hoverGroupName: string | null = null;

    const cleanup = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("is-dragging-widget");
      setActiveDrag(null);
      setDropIndicator(null);
      tauriBackend.invoke("clear_drop_hover").catch(() => {});
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        dragging = false;
        cleanup();
      }
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragging) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
        dragging = true;
        document.body.classList.add("is-dragging-widget");
      }

      const isInside =
        ev.clientX >= -14 &&
        ev.clientX <= window.innerWidth + 14 &&
        ev.clientY >= -14 &&
        ev.clientY <= window.innerHeight + 14;

      if (isInside) {
        if (lastOutside) {
          lastOutside = false;
          hoverGroupName = null;
          tauriBackend.invoke("clear_drop_hover").catch(() => {});
        }
        const slots = readSlotBounds(flowRef.current);
        const nextDrop = computeSlotDropTarget(slots, w.id, ev.clientX, ev.clientY);
        lastDrop = nextDrop;
        setDropIndicator((prev) =>
          prev?.widgetId === nextDrop?.widgetId && prev?.position === nextDrop?.position
            ? prev
            : nextDrop,
        );
      } else {
        lastOutside = true;
        if (lastDrop !== null) {
          lastDrop = null;
          setDropIndicator(null);
        }
        const now = performance.now();
        if (now - lastHoverCheck > 55) {
          lastHoverCheck = now;
          tauriBackend
            .invoke<string | null>("check_point_drop_hover", {
              monitorId,
              viewId,
              fromGroupId: groupId,
              clientX: ev.clientX,
              clientY: ev.clientY,
            })
            .then((targetGid) => {
              const gTitle = targetGid
                ? (view?.groups.find((g) => g.id === targetGid)?.title ?? "Grupa")
                : null;
              hoverGroupName = gTitle;
              setActiveDrag((prev) => (prev ? { ...prev, hoverGroupName: gTitle } : null));
            })
            .catch(() => {});
        }
      }

      setActiveDrag({
        widgetId: w.id,
        name: w.name,
        clientX: ev.clientX,
        clientY: ev.clientY,
        isOutside: !isInside,
        hoverGroupName,
      });
    };

    const onUp = (ev: MouseEvent) => {
      const wasDragging = dragging;
      const finalDrop = lastDrop;
      const finalOutside = lastOutside;
      cleanup();

      if (!wasDragging) return;

      if (!finalOutside && finalDrop && finalDrop.widgetId !== w.id) {
        tauriBackend
          .invoke("reorder_group_widgets", {
            viewId,
            groupId,
            fromWidgetId: w.id,
            toWidgetId: finalDrop.widgetId,
            position: finalDrop.position,
          })
          .catch(() => {});
      } else if (finalOutside) {
        onDetach(w.id, ev.clientX, ev.clientY);
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("keydown", onKeyDown);
  };

  return { activeDrag, dropIndicator, startWidgetDrag };
}
