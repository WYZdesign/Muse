import { describe, it, expect } from "vitest";
import { PAID_TIER_IDS, STUDIO_TIER_IDS, isPaidTier, isStudioTier } from "./subscription-tiers";

describe("subscription tiers", () => {
  it("treats every paid id as paid", () => {
    for (const id of PAID_TIER_IDS) expect(isPaidTier(id)).toBe(true);
  });
  it("does not treat free or unknown ids as paid", () => {
    expect(isPaidTier("free")).toBe(false);
    expect(isPaidTier("")).toBe(false);
    expect(isPaidTier(null)).toBe(false);
    expect(isPaidTier(undefined)).toBe(false);
  });
  it("studio tiers are a subset of paid tiers", () => {
    for (const id of STUDIO_TIER_IDS) {
      expect(isStudioTier(id)).toBe(true);
      expect(isPaidTier(id)).toBe(true);
    }
    expect(isStudioTier("muse_pro")).toBe(false);
  });
});
