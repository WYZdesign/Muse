import { describe, it, expect } from "vitest";
import { hexToRgba } from "./color";

describe("hexToRgba", () => {
  it("converts a six-digit hex to rgba", () => {
    expect(hexToRgba("#ff8000", 0.5)).toBe("rgba(255, 128, 0, 0.5)");
  });
  it("handles black and white", () => {
    expect(hexToRgba("#000000", 1)).toBe("rgba(0, 0, 0, 1)");
    expect(hexToRgba("#ffffff", 0)).toBe("rgba(255, 255, 255, 0)");
  });
});
