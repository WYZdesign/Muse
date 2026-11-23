import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FRAME_MS, lerpFactor, startFixedStepLoop } from "./frame-time";

describe("lerpFactor", () => {
  it("equals k at exactly one 60 Hz frame", () => {
    expect(lerpFactor(0.08, FRAME_MS)).toBeCloseTo(0.08, 6);
  });
  it("two 120 Hz frames compose to one 60 Hz frame", () => {
    const half = lerpFactor(0.16, FRAME_MS / 2);
    expect(1 - (1 - half) * (1 - half)).toBeCloseTo(0.16, 6);
  });
  it("clamps huge gaps (tab resume) and negative dt", () => {
    expect(lerpFactor(0.1, 60000)).toBeLessThan(1);
    expect(lerpFactor(0.1, -5)).toBe(0);
  });
});

describe("startFixedStepLoop", () => {
  let cbs: Array<(t: number) => void>;
  beforeEach(() => {
    cbs = [];
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => { cbs.push(cb); return cbs.length; });
    vi.stubGlobal("cancelAnimationFrame", () => { cbs = []; });
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", { hidden: false, addEventListener: () => {}, removeEventListener: () => {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  const run = (hz: number, seconds: number) => {
    const step = vi.fn();
    const stop = startFixedStepLoop(step);
    const dt = 1000 / hz;
    let t = 1000;
    for (let i = 0; i <= hz * seconds; i++) {
      const cb = cbs.shift();
      cb?.(t);
      t += dt;
    }
    stop();
    return step.mock.calls.length;
  };

  it("steps ~60 per second at 60, 120 and 144 Hz alike", () => {
    for (const hz of [60, 120, 144]) {
      const n = run(hz, 2);
      expect(n).toBeGreaterThan(112);
      expect(n).toBeLessThan(124);
    }
  });
  it("catches up on a 30 Hz display", () => {
    const n = run(30, 2);
    expect(n).toBeGreaterThan(112);
    expect(n).toBeLessThan(124);
  });
});
