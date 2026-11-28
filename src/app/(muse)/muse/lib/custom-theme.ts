/**
 * Custom accent colour for the Muse themes. A saved {hue, saturation, shade,
 * tint} is turned into the same CSS variables the preset `[data-theme]` blocks
 * set, written inline on <html> so it wins over any preset. Choosing a preset
 * (or Reset) clears it.
 */

export type CustomTheme = { h: number; s: number; shade: number; tint: number };
export const CUSTOM_THEME_KEY = "muse_custom_theme";
export const CUSTOM_THEME_EVENT = "muse-custom-theme";
export const DEFAULT_CUSTOM: CustomTheme = { h: 12, s: 100, shade: 0, tint: 0 };

const VARS = ["--coral", "--theme-accent", "--gold", "--theme-gold", "--pink", "--lavender", "--mint", "--theme-glow", "--theme-border", "--theme-bg-tint"] as const;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function sanitizeCustom(v: Partial<CustomTheme> | null | undefined): CustomTheme {
  const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
  return {
    h: ((num(v?.h, DEFAULT_CUSTOM.h) % 360) + 360) % 360,
    s: clamp(num(v?.s, DEFAULT_CUSTOM.s), 0, 100),
    shade: clamp(num(v?.shade, 0), 0, 100),
    tint: clamp(num(v?.tint, 0), 0, 100),
  };
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100, lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const mix = (c: [number, number, number], to: number, pct: number): [number, number, number] =>
  c.map((v) => Math.round(v + (to - v) * (pct / 100))) as [number, number, number];

export const rgbToHex = ([r, g, b]: [number, number, number]) =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

/** Final colour for a hue offset: base HSL, then shade (toward black), then tint (toward white). */
export function customColor(c: CustomTheme, hueOffset = 0, lightness = 60): [number, number, number] {
  const base = hslToRgb((c.h + hueOffset + 360) % 360, c.s, lightness);
  return mix(mix(base, 0, c.shade), 255, c.tint);
}

export function customThemeVars(input: CustomTheme): Record<string, string> {
  const c = sanitizeCustom(input);
  const accent = customColor(c);
  const [r, g, b] = accent;
  return {
    "--coral": rgbToHex(accent),
    "--theme-accent": rgbToHex(accent),
    "--gold": rgbToHex(customColor(c, 45, 62)),
    "--theme-gold": rgbToHex(customColor(c, 45, 62)),
    "--pink": rgbToHex(customColor(c, -25, 78)),
    "--lavender": rgbToHex(customColor(c, 90, 72)),
    "--mint": rgbToHex(customColor(c, 150, 72)),
    "--theme-glow": `rgba(${r}, ${g}, ${b}, 0.15)`,
    "--theme-border": `rgba(${r}, ${g}, ${b}, 0.15)`,
    "--theme-bg-tint": `rgba(${r}, ${g}, ${b}, 0.05)`,
  };
}

export function loadCustomTheme(): CustomTheme | null {
  try {
    const raw = localStorage.getItem(CUSTOM_THEME_KEY);
    return raw ? sanitizeCustom(JSON.parse(raw)) : null;
  } catch { return null; }
}

export function applyCustomTheme(c: CustomTheme | null): void {
  const style = document.documentElement.style;
  if (!c) { VARS.forEach((v) => style.removeProperty(v)); return; }
  for (const [k, v] of Object.entries(customThemeVars(c))) style.setProperty(k, v);
}

export function saveCustomTheme(c: CustomTheme | null): void {
  try {
    if (c) localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify(sanitizeCustom(c)));
    else localStorage.removeItem(CUSTOM_THEME_KEY);
  } catch { /* storage unavailable: still applied for this session */ }
  applyCustomTheme(c ? sanitizeCustom(c) : null);
  try { window.dispatchEvent(new Event(CUSTOM_THEME_EVENT)); } catch { /* non-browser */ }
}
