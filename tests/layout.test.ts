import { describe, expect, it } from "vite-plus/test";
import {
  computeEffectiveColumns,
  computeFittedGroupWidth,
  computeResizedRect,
  computeSlotDropTarget,
  SlotBounds,
} from "../src/domain/layout";

describe("layout geometry", () => {
  it("keeps 2 columns when two 360px cards fit inside 736px group", () => {
    const cols = computeEffectiveColumns([360, 360, 360, 360], 2, 736, 8, true);
    expect(cols).toBe(2);
  });

  it("never exceeds configured maxColumns even when group is very wide", () => {
    const cols = computeEffectiveColumns([360, 360, 360, 360], 2, 1600, 8, true);
    expect(cols).toBe(2);
  });

  it("wraps down to 1 column when group width is too narrow for 2 cards", () => {
    const cols = computeEffectiveColumns([360, 360], 2, 500, 8, true);
    expect(cols).toBe(1);
  });

  it("computes tight fitted group width for 2 columns", () => {
    expect(computeFittedGroupWidth([360, 360], 2, 8, true)).toBe(734);
    expect(computeFittedGroupWidth([360, 360], 2, 8, false)).toBe(746);
  });

  it("resizes rectangles accurately in all 8 directions with origin shifting", () => {
    const start = { x: 100, y: 100, width: 400, height: 300 };
    const bounds = {
      minWidth: 200,
      maxWidth: 1000,
      minHeight: 120,
      maxHeight: 800,
      adjustOrigin: true,
    };

    expect(computeResizedRect(start, "e", 50, 20, bounds)).toEqual({
      x: 100,
      y: 100,
      width: 450,
      height: 300,
    });
    expect(computeResizedRect(start, "w", -50, 0, bounds)).toEqual({
      x: 50,
      y: 100,
      width: 450,
      height: 300,
    });
    expect(computeResizedRect(start, "nw", 60, 40, bounds)).toEqual({
      x: 160,
      y: 140,
      width: 340,
      height: 260,
    });
    expect(computeResizedRect(start, "se", 900, -500, bounds)).toEqual({
      x: 100,
      y: 100,
      width: 1000,
      height: 120,
    });
  });

  it("keeps origin fixed when adjustOrigin is false (in-group widget resize)", () => {
    const start = { x: 0, y: 0, width: 360, height: 210 };
    const res = computeResizedRect(start, "nw", -40, -30, {
      minWidth: 160,
      maxWidth: 1400,
      minHeight: 100,
      maxHeight: 1200,
      adjustOrigin: false,
    });
    expect(res).toEqual({ x: 0, y: 0, width: 400, height: 240 });
  });

  it("computes squeeze drop targets for before/after, self no-op, and gap snapping", () => {
    const slots: SlotBounds[] = [
      { id: "w1", name: "Clock", left: 0, right: 360, top: 0, bottom: 210 },
      { id: "w2", name: "Weather", left: 368, right: 728, top: 0, bottom: 210 },
      { id: "w3", name: "Bitcoin", left: 0, right: 360, top: 218, bottom: 428 },
    ];

    // Hovering own slot -> null (no-op)
    expect(computeSlotDropTarget(slots, "w1", 100, 100)).toBeNull();
    // Hovering left half of Weather -> before Weather
    expect(computeSlotDropTarget(slots, "w1", 400, 100)).toEqual({
      widgetId: "w2",
      targetName: "Weather",
      position: "before",
    });
    // Hovering right half of Weather -> after Weather
    expect(computeSlotDropTarget(slots, "w1", 650, 100)).toEqual({
      widgetId: "w2",
      targetName: "Weather",
      position: "after",
    });
    // Hovering gap below row 1 near Bitcoin -> before Bitcoin
    expect(computeSlotDropTarget(slots, "w1", 80, 214)).toEqual({
      widgetId: "w3",
      targetName: "Bitcoin",
      position: "before",
    });
  });
});
