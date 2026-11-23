/**
 * Frame-rate independence helpers for requestAnimationFrame loops.
 *
 * rAF fires once per display refresh: 60 Hz on most screens, but 90/120/144 Hz
 * on modern phones, iPad Pro / ProMotion Macs and gaming monitors, and 30 Hz in
 * low-power mode. Animation code that adds a fixed amount per callback
 * (`x += vx`, `life++`, `v += (target - v) * 0.1`) therefore runs 2x faster on a
 * 120 Hz display, which looks "fast-forwarded". Everything here keeps the
 * original per-frame tuning (calibrated at 60 Hz) but advances it by real
 * elapsed time instead.
 */

/** Duration of one 60 Hz frame in ms. All per-frame constants are tuned to this. */
export const FRAME_MS = 1000 / 60;

/**
 * Exponential-smoothing factor for `v += (target - v) * k`, where `k` was tuned
 * per 60 Hz frame. Returns the equivalent factor for `dtMs` of elapsed time, so
 * the smoothing converges at the same wall-clock speed at any refresh rate.
 */
export function lerpFactor(k: number, dtMs: number): number {
  const frames = Math.max(0, Math.min(dtMs, 100)) / FRAME_MS;
  return 1 - Math.pow(1 - k, frames);
}

/**
 * Run `step()` at a fixed 60 steps per second regardless of display refresh rate.
 * `step` is the original once-per-frame update+draw body (it must NOT schedule
 * rAF itself). Faster displays simply skip callbacks (so the animation also
 * stops over-drawing at 120/144 Hz); slower ones run up to `maxCatchUp` steps per
 * callback. The clock resets when the tab is hidden, so returning to the tab
 * never fast-forwards through the time that passed. Returns a stop function.
 */
export function startFixedStepLoop(step: () => void, maxCatchUp = 3): () => void {
  if (typeof window === "undefined") return () => {};
  let raf = 0;
  let last = 0;
  let acc = 0;
  let stopped = false;

  const frame = (now: number) => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    if (!last) { last = now; return; }
    acc = Math.min(acc + (now - last), FRAME_MS * maxCatchUp + FRAME_MS);
    last = now;
    // 1.5 ms of slack stops a 60 Hz display (16.67 ms +/- jitter) from
    // alternating 0 and 2 steps, which reads as stutter.
    let n = 0;
    while (acc >= FRAME_MS - 1.5 && n < maxCatchUp) {
      step();
      acc = Math.max(0, acc - FRAME_MS);
      n++;
    }
  };

  const onVis = () => {
    cancelAnimationFrame(raf);
    last = 0; acc = 0;
    if (!document.hidden && !stopped) raf = requestAnimationFrame(frame);
  };

  document.addEventListener("visibilitychange", onVis);
  if (!document.hidden) raf = requestAnimationFrame(frame);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", onVis);
  };
}
