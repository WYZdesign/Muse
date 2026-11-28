import { describe, it, expect } from "vitest";
import { calcMatchScore } from "./get-shared";

describe("calcMatchScore", () => {
  it("starts at the 40 baseline for empty profiles", () => {
    expect(calcMatchScore({}, {})).toBe(40);
  });
  it("caps shared-style bonus at 21", () => {
    const styles = ["a", "b", "c", "d", "e"];
    expect(calcMatchScore({ styles }, { styles })).toBe(61);
  });
  it("adds bonus for verified target", () => {
    expect(calcMatchScore({}, { verified: true })).toBe(43);
  });
  it("rewards behind/front pairs that look for each other", () => {
    const a = { type: "Photographer", looking: ["Model"] };
    const b = { type: "Model", looking: ["Photographer"] };
    // 40 + looking overlap 0 + a looks type 8 + side 6 + mutual 4
    expect(calcMatchScore(a, b)).toBe(58);
  });
  it("never exceeds 99", () => {
    const p = { styles: ["a", "b", "c"], looking: ["model"], type: "Model", zodiac: "Aries", chinese: "Dragon", mbti: "INTJ", life_path: 3, verified: true };
    expect(calcMatchScore(p, { ...p, type: "Photographer", looking: ["model", "photographer"] })).toBeLessThanOrEqual(99);
  });
  it("tolerates non-array styles/looking", () => {
    expect(calcMatchScore({ styles: "x", looking: null }, { styles: 5 })).toBe(40);
  });
});
