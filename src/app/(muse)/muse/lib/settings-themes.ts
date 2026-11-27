/** Theme ids and short labels shown in Settings > Appearance. */

export const THEME_ABBR: Record<string, string> = { lasunset: "SUNSET", deepspace: "SPACE", nebula: "NEBULA", deepsea: "DEEPSEA", cinder: "CINDER", boreal: "BOREAL", sunrise: "SUNRISE", daylight: "DAY", sky: "SKY", rose: "ROSE", meadow: "MEADOW", frost: "FROST" };
export const DARK_THEMES = ["lasunset", "deepspace", "nebula", "deepsea", "cinder", "boreal"] as const;
export const LIGHT_THEMES = ["sunrise", "daylight", "sky", "rose", "meadow", "frost"] as const;
