/** Presentational building blocks for the public landing page: reveal/parallax/tilt hooks, count-up, cursor, marquee and FAQ item. */
"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { lerpFactor, FRAME_MS } from "@/lib/frame-time";
import { FiChevronDown } from "@/components/icons/muse-icons";

type DeviceOrientationEventCtor = { requestPermission?: () => Promise<unknown> };
/* ── Mystical curly section divider ── */
export function SectionDivider() {
  return (
    <div className="muse-divider" aria-hidden="true">
      <svg viewBox="0 0 1200 56" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="museDivGrad" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffd700" stopOpacity="0" />
            <stop offset="0.25" stopColor="#ff8a80" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#ffd700" stopOpacity="0.95" />
            <stop offset="0.75" stopColor="#d4a5ff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#d4a5ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M140 28 C 280 28, 400 28, 540 28" stroke="url(#museDivGrad)" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
        <path d="M660 28 C 800 28, 920 28, 1060 28" stroke="url(#museDivGrad)" strokeWidth="1" strokeLinecap="round" opacity="0.45" />
        <path d="M545 28 C 556 10, 586 10, 600 28 C 614 46, 644 46, 655 28" stroke="#ffd700" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
        <path d="M600 14 L 606 24 L 616 28 L 606 32 L 600 42 L 594 32 L 584 28 L 594 24 Z" fill="#ffd700" opacity="0.9" />
      </svg>
    </div>
  );
}

/* ── In-view hook ── */
export function useInView<T extends HTMLElement>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/* ── Reveal wrapper ── */
export function Reveal({ children, delay = 0, className = "", scale = false }: { children: React.ReactNode; delay?: number; className?: string; scale?: boolean }) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`muse-reveal ${scale ? "scale-in" : ""} ${inView ? "in" : ""} ${className}`} style={{ "--rd": `${delay}s` } as React.CSSProperties}>
      {children}
    </div>
  );
}

/* ── Split text reveal ── */
export function SplitText({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  const { ref, inView } = useInView<HTMLSpanElement>(0.4);
  const words = text.split(" ");
  return (
    <span ref={ref} className={`muse-split ${inView ? "in" : ""} ${className}`}>
      {words.map((w, i) => (
        <span key={i} className="word" style={{ marginRight: i < words.length - 1 ? "0.24em" : 0 }}>
          <span style={{ "--sd": `${delay + i * 0.06}s` } as React.CSSProperties}>{w}</span>
        </span>
      ))}
    </span>
  );
}

/* ── Magnetic wrapper ── */
export function Magnetic({ children, strength = 0.25 }: { children: React.ReactNode; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current;
    if (!el || window.matchMedia("(hover: none)").matches) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
  }, [strength]);
  const onLeave = useCallback(() => {
    const el = ref.current;
    if (el) el.style.transform = "translate(0,0)";
  }, []);
  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} style={{ transition: "transform .18s ease-out", display: "inline-block" }}>
      {children}
    </div>
  );
}

/* ── Mouse + gyroscope parallax ──
   The `(hover: none)` bail below used to sit before either listener was
   attached, which meant it killed the deviceorientation listener too — so
   the "gyroscope" half of this hook was dead code on every touch device,
   i.e. exactly the devices it was written for. Desktop (hover:hover) still
   gets the mouse-driven version; touch devices now get the phone-tilt
   version instead of neither. */
export function useParallax<T extends HTMLElement>(strength = 16) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const hoverCapable = window.matchMedia?.("(hover: hover)").matches;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMouse = (e: MouseEvent) => { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; };
    const onOrient = (e: DeviceOrientationEvent) => { const g = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 45)); const b = Math.max(-1, Math.min(1, (e.beta ?? 0) / 90)); tx = g; ty = b; };
    const onFirstTouch = () => {
      const w = window as unknown as { DeviceOrientationEvent?: DeviceOrientationEventCtor };
      const DOE = w.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === "function") DOE.requestPermission().catch(() => {});
    };
    let raf = 0, last = 0;
    const tick = (now: number) => {
      // dt-scaled so the easing speed is identical on 60/120/144 Hz displays.
      const k = lerpFactor(0.08, last ? now - last : FRAME_MS); last = now;
      cx += (tx - cx) * k; cy += (ty - cy) * k;
      el.querySelectorAll<HTMLElement>("[data-depth]").forEach((n) => { const d = parseFloat(n.dataset.depth || "0"); n.style.transform = `translate(${cx * d * strength}px, ${cy * d * strength}px)`; });
      raf = requestAnimationFrame(tick);
    };
    if (hoverCapable) addEventListener("mousemove", onMouse);
    else el.addEventListener("touchstart", onFirstTouch, { once: true, passive: true });
    addEventListener("deviceorientation", onOrient);
    raf = requestAnimationFrame(tick);
    return () => { removeEventListener("mousemove", onMouse); removeEventListener("deviceorientation", onOrient); el.removeEventListener("touchstart", onFirstTouch); cancelAnimationFrame(raf); };
  }, [strength]);
  return ref;
}

/* ── Count-up number ── */
export function CountUp({ end, duration = 1600 }: { end: number; duration?: number }) {
  const { ref, inView } = useInView<HTMLSpanElement>(0.5);
  // Initialise to the real value so SSR HTML, crawlers, share-preview bots and
  // reduced-motion users all see the actual count (never "0"). Motion users get
  // the count-up animation once it hydrates and scrolls into view.
  const [val, setVal] = useState(end);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const hasIO = typeof IntersectionObserver !== "undefined";
    if (reduce || !hasIO) return; // keep the real number
    setAnimate(true);
    setVal(0);
  }, []);
  // Keep the shown value in sync when we are NOT animating (reduced motion,
  // no IntersectionObserver, or the count arrives after mount from the stats
  // fetch). Previously val froze at its initial 0 and never picked up the
  // real count for those users.
  useEffect(() => {
    if (!animate) setVal(end);
  }, [animate, end]);
  useEffect(() => {
    if (!animate || !inView) return;
    let start = 0;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      setVal(Math.round(end * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [animate, inView, end, duration]);
  return <span ref={ref}>{val.toLocaleString()}</span>;
}

/* ── 3D tilt card ── */
export function TiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el || window.matchMedia("(hover: none)").matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * 9}deg) rotateX(${-py * 9}deg) translateY(-4px)`;
  };
  const onLeave = () => { const el = ref.current; if (el) el.style.transform = "perspective(900px) rotateY(0) rotateX(0) translateY(0)"; };
  return <div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} className={`muse-tilt ${className}`}>{children}</div>;
}

/* ── Floating particles ── */
export function Particles({ count = 16 }: { count?: number }) {
  return (
    <div className="muse-particles" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} className="muse-particle" style={{ "--x": `${(i * 61) % 100}%`, "--d": `${14 + (i % 8) * 2}s`, "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}

/* ── Bouncing scroll cue ── */
export function ScrollCue() {
  return (
    <div className="muse-scroll-cue" aria-hidden="true">
      <div className="chev">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
      </div>
    </div>
  );
}

/* ── Custom cursor ── */
export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(hover: none)").matches) return;
    const dot = dotRef.current, ring = ringRef.current;
    if (!dot || !ring) return;
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, hovering = false;
    const onMove = (e: MouseEvent) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%,-50%)`;
      const t = e.target as HTMLElement;
      const hov = !!t.closest("a, button, input, select, .muse-feature-card, .muse-tier-card");
      if (hov !== hovering) { hovering = hov; ring.classList.toggle("hovering", hov); }
    };
    const onDown = () => ring.classList.add("clicking");
    const onUp = () => ring.classList.remove("clicking");
    let last = 0;
    const tick = (now: number) => {
      const k = lerpFactor(0.16, last ? now - last : FRAME_MS); last = now;
      rx += (mx - rx) * k; ry += (my - ry) * k;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
      requestAnimationFrame(tick);
    };
    addEventListener("mousemove", onMove);
    addEventListener("mousedown", onDown);
    addEventListener("mouseup", onUp);
    const raf = requestAnimationFrame(tick);
    return () => { removeEventListener("mousemove", onMove); removeEventListener("mousedown", onDown); removeEventListener("mouseup", onUp); cancelAnimationFrame(raf); };
  }, []);
  return (
    <>
      <div ref={dotRef} className="muse-cursor-dot" />
      <div ref={ringRef} className="muse-cursor-ring" />
    </>
  );
}

/* ── Marquee ── */
export const MARQUEE = ["Photographers", "Models", "Filmmakers", "Musicians", "Designers", "Actors", "Directors", "Artists"];
export function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className="muse-marquee" aria-hidden="true">
      <div className="muse-marquee-track">
        {items.map((w, i) => (
          <span key={i} className={`muse-marquee-item ${i % 3 === 0 ? "solid" : i % 3 === 1 ? "outline" : "dim"}`}>
            {w} <span style={{ opacity: 0.4, marginLeft: "0.6em" }}>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`muse-faq-item ${open ? "open" : ""}`} role="button" tabIndex={0} aria-expanded={open} onClick={() => setOpen(v => !v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(v => !v); } }}>
      <div className="muse-faq-q"><span>{q}</span><FiChevronDown size={18} className="muse-faq-chev" /></div>
      <div className="muse-faq-a">{a}</div>
    </div>
  );
}

