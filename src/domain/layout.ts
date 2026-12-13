import { clampNumber, DEFAULT_CARD_WIDTH, MIN_GROUP_WIDTH } from "./constants";

export type ResizeDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ResizeBounds {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  adjustOrigin?: boolean;
}

export interface SlotBounds {
  id: string;
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface DropTarget {
  widgetId: string;
  targetName: string;
  position: "before" | "after";
}

/**
 * Computes how many columns fit inside `groupWidth` without ever exceeding `maxColumns`.
 * Automatically wraps down to fewer columns when widgets do not fit horizontally.
 */
export function computeEffectiveColumns(
  widgetWidths: readonly number[],
  maxColumns: number,
  groupWidth: number,
  widgetGap: number,
  transparentBg: boolean,
): number {
  const maxCols = Math.max(1, maxColumns);
  if (widgetWidths.length === 0) return maxCols;

  const padX = transparentBg ? 4 : 16;
  const borderX = 2;
  const innerAvail = Math.max(160, groupWidth - padX - borderX);

  for (let c = maxCols; c >= 1; c--) {
    const colMax = Array.from({ length: c }, () => 0);
    widgetWidths.forEach((w, idx) => {
      const col = idx % c;
      const cur = colMax[col] ?? 0;
      if (w > cur) colMax[col] = w;
    });

    const used = Math.min(c, widgetWidths.length);
    let needed = 0;
    for (let i = 0; i < used; i++) {
      needed += colMax[i] ?? 0;
    }
    needed += Math.max(0, used - 1) * widgetGap;

    if (needed <= innerAvail + 2) {
      return c;
    }
  }
  return 1;
}

/**
 * Computes the tightest group width that fits all widget widths in `maxColumns`.
 */
export function computeFittedGroupWidth(
  widgetWidths: readonly number[],
  maxColumns: number,
  widgetGap: number,
  transparentBg: boolean,
): number {
  const maxCols = Math.max(1, maxColumns);
  const usedCols = Math.max(1, Math.min(maxCols, widgetWidths.length || maxCols));
  const colMax = Array.from({ length: usedCols }, () => 0);

  if (widgetWidths.length === 0) {
    colMax.fill(DEFAULT_CARD_WIDTH);
  } else {
    widgetWidths.forEach((w, idx) => {
      const col = idx % usedCols;
      const cur = colMax[col] ?? 0;
      if (w > cur) colMax[col] = w;
    });
  }

  const contentW = colMax.reduce((acc, v) => acc + v, 0) + Math.max(0, usedCols - 1) * widgetGap;
  const padX = transparentBg ? 4 : 16;
  const borderX = 2;
  return Math.max(MIN_GROUP_WIDTH, Math.ceil(contentW + padX + borderX));
}

/**
 * Pure 8-direction rectangle resize geometry shared by Groups, Standalone windows, and In-Group widgets.
 */
export function computeResizedRect(
  start: Rect2D,
  dir: ResizeDir,
  dx: number,
  dy: number,
  bounds: ResizeBounds,
): Rect2D {
  const hasE = dir.includes("e");
  const hasW = dir.includes("w");
  const hasS = dir.includes("s");
  const hasN = dir.includes("n");
  const moveOrigin = bounds.adjustOrigin ?? true;

  let nextX = start.x;
  let nextY = start.y;
  let nextW = start.width;
  let nextH = start.height;

  if (hasE) {
    nextW = clampNumber(Math.round(start.width + dx), bounds.minWidth, bounds.maxWidth);
  }
  if (hasW) {
    nextW = clampNumber(Math.round(start.width - dx), bounds.minWidth, bounds.maxWidth);
    if (moveOrigin) {
      nextX = Math.round(start.x + (start.width - nextW));
    }
  }
  if (hasS) {
    nextH = clampNumber(Math.round(start.height + dy), bounds.minHeight, bounds.maxHeight);
  }
  if (hasN) {
    nextH = clampNumber(Math.round(start.height - dy), bounds.minHeight, bounds.maxHeight);
    if (moveOrigin) {
      nextY = Math.round(start.y + (start.height - nextH));
    }
  }

  return { x: nextX, y: nextY, width: nextW, height: nextH };
}

/**
 * Computes which widget slot (and left/right side) a dragged widget will squeeze into.
 * Returns null if the cursor is hovering over the dragged widget's own slot or if no other slots exist.
 */
export function computeSlotDropTarget(
  slots: readonly SlotBounds[],
  draggedWidgetId: string,
  clientX: number,
  clientY: number,
): DropTarget | null {
  const selfSlot = slots.find((s) => s.id === draggedWidgetId);
  if (
    selfSlot &&
    clientX >= selfSlot.left &&
    clientX <= selfSlot.right &&
    clientY >= selfSlot.top &&
    clientY <= selfSlot.bottom
  ) {
    return null;
  }

  // Direct hit over another slot
  for (const slot of slots) {
    if (slot.id === draggedWidgetId) continue;
    if (
      clientX >= slot.left &&
      clientX <= slot.right &&
      clientY >= slot.top &&
      clientY <= slot.bottom
    ) {
      const midX = (slot.left + slot.right) / 2;
      return {
        widgetId: slot.id,
        targetName: slot.name,
        position: clientX < midX ? "before" : "after",
      };
    }
  }

  // Gap between slots -> nearest slot weighted vertically to keep row stability
  let best: DropTarget | null = null;
  let bestDist = Infinity;

  for (const slot of slots) {
    if (slot.id === draggedWidgetId) continue;
    const cx = (slot.left + slot.right) / 2;
    const cy = (slot.top + slot.bottom) / 2;
    const dist = Math.hypot(clientX - cx, (clientY - cy) * 1.6);
    if (dist < bestDist) {
      bestDist = dist;
      best = {
        widgetId: slot.id,
        targetName: slot.name,
        position: clientX < cx ? "before" : "after",
      };
    }
  }

  return best;
}
