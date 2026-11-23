/** Shared device-tilt engine: one smoothed gyroscope listener polled by rAF loops for parallax effects, plus the iOS motion-permission request and the flat spatial-scene helper. */
"use client";
import { lerpFactor, FRAME_MS } from "@/lib/frame-time";

/**
 * Shared device-tilt engine — one global `deviceorientation` listener + a
 * smoothed (x, y) value, polled by whichever screens want a gyroscope-driven
 * 3D/parallax effect (BackgroundScene's cosmic orbs, Discover's swipe-card
 * hero tilt, and anywhere else this gets applied).
 *
 * Deliberately NOT a React hook that re-renders components on every frame —
 * continuous motion values in this codebase are handled by direct DOM style
 * mutation inside a requestAnimationFrame loop (see the swipe-drag logic and
 * BackgroundScene's own orb animation), not React state. Consumers call
 * `ensureDeviceTiltActive()` once and then read `getDeviceTilt()` inside
 * their own rAF loop.
 *
 * iOS 13+ Safari (and Capacitor's WKWebView, which this app ships in — see
 * ios/App) requires `DeviceOrientationEvent.requestPermission()` to be
 * called from inside a direct user-gesture handler before orientation events
 * will ever fire. `requestMotionPermission()` is exported so callers can wire
 * it to a real gesture (a tap/pointerdown); `page.tsx` wires it to the app's
 * very first touch so nothing extra is needed per-screen. On Android and
 * desktop browsers this call doesn't exist and is skipped — orientation
 * events just work (or don't, e.g. a laptop with no sensor, which is exactly
 * what the smoothing/idle-at-zero behavior below already handles gracefully).
 */

export type DeviceTilt = { x: number; y: number };

let started = false;
let permissionRequested = false;
let raw: DeviceTilt = { x: 0, y: 0 };
const smoothed: DeviceTilt = { x: 0, y: 0 };
let smoothRaf = 0;
let reducedMotion = false;

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function onOrientation(e: DeviceOrientationEvent) {
  // gamma: left/right tilt (-90..90), beta: front/back tilt (-180..180).
  // Clamped and scaled to a -1..1 range — this drives ambient motion, not a
  // precise instrument, so the clamp range favors a natural "resting in your
  // hand" tilt over requiring an exaggerated angle. Divisors tightened from
  // 35/55 (Torreé: felt on-device but "very subtle") so a normal in-hand
  // tilt reaches the ±1 clamp sooner — same natural motion, more visible
  // amplitude — without touching each consumer's own multiplier.
  const g = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 22));
  const b = Math.max(-1, Math.min(1, (e.beta ?? 0) / 36 - 0.4)); // -0.4 offset: beta≈45° is a natural resting hold, not flat
  raw = { x: g, y: b };
}

let smoothLast = 0;
function smoothTick(now: number = performance.now()) {
  const k = lerpFactor(0.06, smoothLast ? now - smoothLast : FRAME_MS); smoothLast = now;
  smoothed.x += (raw.x - smoothed.x) * k;
  smoothed.y += (raw.y - smoothed.y) * k;
  smoothRaf = requestAnimationFrame(smoothTick);
}

/** Idempotent — safe to call from every screen/component that wants tilt. */
export function ensureDeviceTiltActive() {
  if (started || typeof window === "undefined") return;
  reducedMotion = prefersReducedMotion();
  if (reducedMotion) return; // never attach listeners; getDeviceTilt() stays {0,0}
  started = true;
  // Mobile-only: only attach the gyroscope listener. Desktop gets no motion —
  // no mouse-move fallback, no parallax, no ambient drift. Consumers reading
  // getDeviceTilt() on desktop will always receive {0,0}.
  window.addEventListener("deviceorientation", onOrientation, { passive: true });
  smoothRaf = requestAnimationFrame(smoothTick);
}

/** Latest smoothed tilt, roughly -1..1 on each axis. {0,0} if inactive/reduced-motion. */
export function getDeviceTilt(): DeviceTilt {
  return reducedMotion ? { x: 0, y: 0 } : smoothed;
}

/**
 * Call from inside a real user-gesture event handler (pointerdown/touchstart/
 * click) — iOS silently ignores the permission grant otherwise. No-ops on
 * every platform that doesn't gate orientation behind a permission prompt
 * (Android, desktop, and iOS versions before 13), and only ever prompts once
 * per session.
 */
export function requestMotionPermission() {
  if (permissionRequested || typeof window === "undefined") return;
  const anyDOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<"granted" | "denied" | "prompt"> } }).DeviceOrientationEvent;
  if (!anyDOE || typeof anyDOE.requestPermission !== "function") return; // nothing to request on this platform
  permissionRequested = true;
  anyDOE.requestPermission().catch(() => {
    // Denied or unsupported — getDeviceTilt() just keeps returning the mouse
    // fallback (or {0,0} on a touch device with no mouse), no error surfaced
    // to the user. This is ambient polish, not a feature anything depends on.
    // intentionally ignored
  });
}

/**
 * Spatial Scenes — reusable parallax engine for any card with an image.
 *
 * Applies the Apple-style "spatial scene" effect: the background image shifts
 * and rotates with device tilt, while an optional info/overlay layer shifts in
 * the opposite direction to create a layered depth illusion.
 *
 * Returns a cleanup function (cancel the rAF loop). Call from a useEffect.
 *
 * @param cardSelector  CSS selector for the card container (e.g. ".conn-card")
 * @param imgSelector   CSS selector for the image inside (e.g. "img")
 * @param infoSelector  CSS selector for the foreground info layer (optional)
 * @param opts           Tuning knobs — all optional, sensible defaults
 */
export function createSpatialScene(
  cardSelector: string,
  imgSelector: string,
  infoSelector?: string,
  opts?: { imgShift?: number; imgRotate?: number; infoShift?: number; containerShift?: number; scale?: number }
): () => void {
  if (typeof window === "undefined") return () => {};
  ensureDeviceTiltActive();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return () => {};

  const { imgShift = 15, imgRotate = 18, infoShift = 15, containerShift = 8, scale = 1.12 } = opts || {};
  let raf = 0;

  const tick = () => {
    const { x, y } = getDeviceTilt();
    const cards = document.querySelectorAll<HTMLElement>(cardSelector);
    cards.forEach((card) => {
      const img = card.querySelector(imgSelector) as HTMLElement | null;
      const info = infoSelector ? card.querySelector(infoSelector) as HTMLElement | null : null;

      card.style.transform = `translate(${x * containerShift}px, ${y * containerShift}px)`;
      if (img) {
        img.style.transform = `perspective(800px) rotateY(${x * imgRotate}deg) rotateX(${-y * imgRotate}deg) translate(${-x * imgShift}px, ${-y * imgShift}px) scale(${scale})`;
      }
      if (info) {
        info.style.transform = `translate(${-x * infoShift}px, ${-y * infoShift}px)`;
        info.style.transition = "transform 0.1s ease-out";
      }
    });
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
