import React from "react";
import { computeResizedRect, Rect2D, ResizeBounds, ResizeDir } from "../domain/layout";

interface PointerResizeConfig {
  enabled: boolean;
  scale: number;
  startRect: Rect2D;
  initialHeight?: number;
  bounds: ResizeBounds;
  onMove: (rect: Rect2D, nextHeight: number | undefined) => void;
  onCommit: (rect: Rect2D, nextHeight: number | undefined) => void;
}

/**
 * Shared 8-direction pointer resize controller used by GroupWindow,
 * StandaloneWidgetWindow, and individual widget slots inside a group.
 */
export function beginPointerResize(
  dir: ResizeDir,
  e: React.MouseEvent,
  cfg: PointerResizeConfig,
): void {
  if (!cfg.enabled || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  const startScreenX = e.screenX;
  const startScreenY = e.screenY;
  const hasVertical = dir.includes("n") || dir.includes("s");

  let lastRect: Rect2D = { ...cfg.startRect };
  let lastHeight: number | undefined = cfg.initialHeight;
  let moved = false;

  const onMove = (ev: MouseEvent) => {
    const dx = (ev.screenX - startScreenX) / cfg.scale;
    const dy = (ev.screenY - startScreenY) / cfg.scale;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && !moved) return;
    moved = true;

    lastRect = computeResizedRect(cfg.startRect, dir, dx, dy, cfg.bounds);
    lastHeight = hasVertical ? lastRect.height : cfg.initialHeight;
    cfg.onMove(lastRect, lastHeight);
  };

  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    if (!moved) return;
    cfg.onCommit(lastRect, lastHeight);
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}
