import { describe, it, expect } from "vitest";
import { hslToRgb, rgbToHex, customColor, customThemeVars, sanitizeCustom } from "./custom-theme";

describe("custom theme", () => {
  it("converts primary hues", () => {
    expect(hslToRgb(0, 100, 50)).toEqual([255, 0, 0]);
    expect(hslToRgb(120, 100, 50)).toEqual([0, 255, 0]);
    expect(hslToRgb(240, 100, 50)).toEqual([0, 0, 255]);
  });
  it("formats hex", () => expect(rgbToHex([255, 128, 0])).toBe("#ff8000"));
  it("shade darkens and tint lightens", () => {
    const base = { h: 200, s: 80, shade: 0, tint: 0 };
    const sum = (c: number[]) => c[0] + c[1] + c[2];
    expect(sum(customColor({ ...base, shade: 50 }))).toBeLessThan(sum(customColor(base)));
    expect(sum(customColor({ ...base, tint: 50 }))).toBeGreaterThan(sum(customColor(base)));
    expect(customColor({ ...base, shade: 100 })).toEqual([0, 0, 0]);
    expect(customColor({ ...base, tint: 100 })).toEqual([255, 255, 255]);
  });
  it("sanitizes junk input", () => {
    expect(sanitizeCustom({ h: -30, s: 500, shade: NaN, tint: -4 })).toEqual({ h: 330, s: 100, shade: 0, tint: 0 });
    expect(sanitizeCustom(null).s).toBe(100);
  });
  it("emits the theme variables", () => {
    const v = customThemeVars({ h: 0, s: 100, shade: 0, tint: 0 });
    expect(v["--theme-accent"]).toBe(v["--coral"]);
    expect(v["--theme-glow"]).toMatch(/^rgba\(/);
  });
});
