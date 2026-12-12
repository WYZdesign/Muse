/** Settings > Appearance: collapsible colour wheel plus hue / shade / tint sliders that restyle the whole app accent. */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_CUSTOM, type CustomTheme, customColor, hslToRgb, loadCustomTheme, rgbToHex, saveCustomTheme,
} from "../lib/custom-theme";

const WHEEL = 168;

function Slider({ label, value, max, onChange, track }: { label: string; value: number; max: number; onChange: (v: number) => void; track: string }) {
  return (
    <label style={{ display: "block", marginTop: 12, fontSize: 12, color: "var(--text-secondary, inherit)" }}>
      <span style={{ display: "flex", justifyContent: "space-between" }}><span>{label}</span><span>{Math.round(value)}{max === 360 ? "°" : "%"}</span></span>
      <input type="range" min={0} max={max} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", marginTop: 6, height: 10, borderRadius: 6, background: track, appearance: "none", WebkitAppearance: "none" }} />
    </label>
  );
}

export default function ThemeCustomizer() {
  const [open, setOpen] = useState(false);
  const [c, setC] = useState<CustomTheme>(DEFAULT_CUSTOM);
  const [active, setActive] = useState(false);
  const wheel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadCustomTheme();
    if (saved) { setC(saved); setActive(true); }
    const onChange = () => setActive(loadCustomTheme() !== null);
    window.addEventListener("muse-custom-theme", onChange);
    return () => window.removeEventListener("muse-custom-theme", onChange);
  }, []);

  const update = useCallback((next: CustomTheme) => { setC(next); setActive(true); saveCustomTheme(next); }, []);

  const pick = (e: React.PointerEvent) => {
    const el = wheel.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const h = ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360;
    const s = Math.min(100, (Math.hypot(x, y) / (r.width / 2)) * 100);
    update({ ...c, h: Math.round(h), s: Math.round(s) });
  };

  const hex = rgbToHex(customColor(c));
  const rad = (c.h - 90) * (Math.PI / 180);
  const dot = { left: WHEEL / 2 + Math.cos(rad) * (c.s / 100) * (WHEEL / 2), top: WHEEL / 2 + Math.sin(rad) * (c.s / 100) * (WHEEL / 2) };
  const mid = rgbToHex(hslToRgb(c.h, c.s, 60));

  return (
    <div style={{ marginTop: 16 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ width: "100%", minHeight: 44, display: "flex", justifyContent: "space-between", alignItems: "center", background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer" }}>
        <span className="settings-group-title" style={{ margin: 0 }}>Customize Colors{active ? " • on" : ""}</span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div style={{ marginTop: 12 }}>
          <div ref={wheel} role="presentation" onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); pick(e); }}
            onPointerMove={(e) => { if (e.buttons) pick(e); }}
            style={{ position: "relative", width: WHEEL, height: WHEEL, margin: "0 auto", borderRadius: "50%", touchAction: "none", cursor: "crosshair",
              background: "radial-gradient(circle, #fff 0%, rgba(255,255,255,0) 70%), conic-gradient(from 0deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}>
            <div style={{ position: "absolute", width: 20, height: 20, marginLeft: -10, marginTop: -10, borderRadius: "50%", border: "3px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,.5)", background: hex, pointerEvents: "none", ...dot }} />
          </div>
          <Slider label="Hue" value={c.h} max={360} onChange={(h) => update({ ...c, h })} track="linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" />
          <Slider label="Shade (darker)" value={c.shade} max={100} onChange={(shade) => update({ ...c, shade })} track={`linear-gradient(90deg, ${mid}, #000)`} />
          <Slider label="Tint (lighter)" value={c.tint} max={100} onChange={(tint) => update({ ...c, tint })} track={`linear-gradient(90deg, ${mid}, #fff)`} />
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
            <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 8, background: hex, border: "1px solid rgba(255,255,255,.3)" }} />
            <code style={{ fontSize: 12 }}>{hex.toUpperCase()}</code>
            <button type="button" className="btn-secondary" style={{ marginLeft: "auto" }}
              onClick={() => { setC(DEFAULT_CUSTOM); setActive(false); saveCustomTheme(null); }}>Reset</button>
          </div>
        </div>
      )}
    </div>
  );
}
