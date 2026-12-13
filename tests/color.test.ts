import { describe, expect, it } from "vite-plus/test";
import { hexToRgb, hsvToRgb, normalizeHexInput, rgbToHex, rgbToHsv } from "../src/domain/color";

describe("color domain utilities", () => {
  it("parses 6-digit and 3-digit hex strings accurately", () => {
    expect(hexToRgb("#22c55e")).toEqual({ r: 34, g: 197, b: 94 });
    expect(hexToRgb("ff8800")).toEqual({ r: 255, g: 136, b: 0 });
    expect(hexToRgb("#0f8")).toEqual({ r: 0, g: 255, b: 136 });
  });

  it("falls back to default green on malformed hex input", () => {
    expect(hexToRgb("not-a-color")).toEqual({ r: 34, g: 197, b: 94 });
  });

  it("clamps RGB channels when formatting to hex", () => {
    expect(rgbToHex(-10, 300, 15.6)).toBe("#00ff10");
  });

  it("round-trips RGB <-> HSV accurately across primary and neutral colors", () => {
    const samples = [
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 255, b: 0 },
      { r: 0, g: 0, b: 255 },
      { r: 34, g: 197, b: 94 },
      { r: 24, g: 24, b: 24 },
      { r: 255, g: 255, b: 255 },
    ];
    for (const sample of samples) {
      const hsv = rgbToHsv(sample.r, sample.g, sample.b);
      const back = hsvToRgb(hsv.h, hsv.s, hsv.v);
      expect(Math.abs(back.r - sample.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.g - sample.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.b - sample.b)).toBeLessThanOrEqual(1);
    }
  });

  it("normalizes user hex input cleanly", () => {
    expect(normalizeHexInput(" #ABC ")).toBe("#aabbcc");
    expect(normalizeHexInput("0C890C")).toBe("#0c890c");
    expect(normalizeHexInput("#12345")).toBeNull();
    expect(normalizeHexInput("zzzzzz")).toBeNull();
  });
});
