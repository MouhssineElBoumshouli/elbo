// team-layer: Elbo's light and dark theme (team/mockups/slice3/README.md). Type, corners and the
// chat card live in the web app's elbo.css. No value import from themePalettes.ts: web lists this
// theme next to those, and mobile has no generated styles for it (web and desktop only).
import type { ThemeColors, ThemeDefinition } from "./themePalettes.ts";

export const ELBO_THEME_ID = "elbo";

/**
 * Elbo's one accent, the app icon's cyan: buttons, the current rail entry, focus, your messages.
 * Change it here and in apps/web/index.html's boot copy (a test keeps them in sync). Every grey
 * below is neutral, so the accent is the only tint.
 */
const ELBO_ACCENT = { light: "#21b0c0", dark: "#21b0c0" } as const;
/**
 * Links and colored text. Cyan on white is 2.6:1, so light mode uses the icon's navy (12:1); navy
 * on dark is 1.4:1, so dark mode keeps the cyan (6.5:1 on the canvas). CSS reads it as
 * update-foreground (elbo.css).
 */
const ELBO_ACCENT_TEXT = { light: "#15355b", dark: "#21b0c0" } as const;

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

/** `amount` of `color` over `base`, as #rrggbb. */
function mix(color: string, base: string, amount: number): string {
  const top = channels(color);
  const bottom = channels(base);
  return `#${top
    .map((value, index) =>
      Math.round(value * amount + bottom[index]! * (1 - amount))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/** WCAG contrast ratio of two #rrggbb colors, 1 to 21. */
export function contrastRatio(first: string, second: string): number {
  const [a, b] = [luminance(first), luminance(second)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Text that reads on the accent: near-black or white, whichever has more contrast (WCAG). */
export function onAccent(accent: string): string {
  return contrastRatio(accent, "#141414") >= contrastRatio(accent, "#ffffff")
    ? "#141414"
    : "#ffffff";
}

function accentColors(accent: string, text: string, canvas: string) {
  const foreground = onAccent(accent);
  return {
    focus: accent,
    accent,
    accentForeground: foreground,
    update: accent,
    updateForeground: text,
    updateSurface: mix(accent, canvas, 0.1),
    accentSurface: mix(accent, canvas, 0.07),
    accentSurfaceForeground: text,
    messageSurface: mix(accent, canvas, 0.07),
    messageAction: accent,
    messageActionForeground: foreground,
    messageActionHover: mix(accent, canvas, 0.85),
    terminalCursor: accent,
    terminalSelection: mix(accent, canvas, 0.18),
  };
}

// Light: a cool grey window under the still map (look/navy.css), white panels and chat column.
const LIGHT_CANVAS = "#ffffff";
const LIGHT: ThemeColors = {
  ...accentColors(ELBO_ACCENT.light, ELBO_ACCENT_TEXT.light, LIGHT_CANVAS),
  searchMatchBackground: "#ffde8b",
  searchMatchForeground: "#21180a",
  searchMatchActiveBackground: "#eea52b",
  searchMatchActiveForeground: "#21180a",
  canvas: LIGHT_CANVAS,
  chrome: "#eef2f7",
  toolbar: "#ffffff",
  toolbarForeground: "#1f1f1f",
  toolbarBorder: "#e3e8ef",
  toolbarControl: "#ffffff",
  toolbarControlForeground: "#1f1f1f",
  toolbarControlHover: "#f2f2f2",
  surface: "#ffffff",
  surfaceRaised: "#fbfbfb",
  surfaceOverlay: "#ffffff",
  text: "#1f1f1f",
  textMuted: "#666666",
  border: "#e3e8ef",
  input: "#d6d6d6",
  secondary: "#f4f4f4",
  secondaryForeground: "#1f1f1f",
  muted: "#f4f4f4",
  mutedForeground: "#666666",
  placeholder: "#7a7a7a",
  secondaryLabel: "#666666",
  iconMuted: "#6e6e6e",
  error: "#e5383b",
  errorForeground: "#b91c1c",
  errorSurface: "#fcebec",
  warning: "#f59e0b",
  warningForeground: "#b45309",
  warningSurface: "#fdf3e1",
  messageForeground: "#1f1f1f",
  codeBackground: "#ffffff",
  codeForeground: "#1f1f1f",
  sidebar: "#ffffff",
  sidebarForeground: "#1f1f1f",
  sidebarMutedForeground: "#666666",
  sidebarControlSurface: "#eef2f7",
  sidebarRowHover: "#f2f5f9",
  sidebarRowActive: "#e9eff7",
  sidebarRowSelected: "#e9eff7",
  sidebarBorder: "#dde4ee",
  terminalBackground: "#ffffff",
  terminalForeground: "#1f1f1f",
  terminalScrollbar: "#d6d6d6",
  terminalScrollbarHover: "#bdbdbd",
};

// Navy ("navy map" look, 2026-12-07): window and chat area share the canvas, so the still map
// (look/navy.css) fades into it; panels are one step lighter with soft borders.
const DARK_CANVAS = "#0a1426";
const DARK: ThemeColors = {
  ...accentColors(ELBO_ACCENT.dark, ELBO_ACCENT_TEXT.dark, DARK_CANVAS),
  searchMatchBackground: "#8c6c1f",
  searchMatchForeground: "#f5f5f5",
  searchMatchActiveBackground: "#eea52b",
  searchMatchActiveForeground: "#21180a",
  canvas: DARK_CANVAS,
  chrome: DARK_CANVAS,
  toolbar: DARK_CANVAS,
  toolbarForeground: "#e6eef8",
  toolbarBorder: "#1e2c47",
  toolbarControl: "#14233f",
  toolbarControlForeground: "#e6eef8",
  toolbarControlHover: "#1a2a49",
  surface: "#101d35",
  surfaceRaised: "#14233f",
  surfaceOverlay: "#14233f",
  text: "#e6eef8",
  textMuted: "#93a6c1",
  border: "#1e2c47",
  input: "#2a3b5c",
  secondary: "#14233f",
  secondaryForeground: "#e6eef8",
  muted: "#14233f",
  mutedForeground: "#93a6c1",
  placeholder: "#7387a6",
  secondaryLabel: "#93a6c1",
  iconMuted: "#8397b4",
  error: "#fb414a",
  errorForeground: "#ff6467",
  errorSurface: "#2b1322",
  warning: "#f59e0b",
  warningForeground: "#fbbf24",
  warningSurface: "#2a2416",
  messageForeground: "#e6eef8",
  codeBackground: "#0d1a30",
  codeForeground: "#e6eef8",
  sidebar: "#101d35",
  sidebarForeground: "#e6eef8",
  sidebarMutedForeground: "#93a6c1",
  sidebarControlSurface: "#14233f",
  sidebarRowHover: "#14233f",
  sidebarRowActive: "#1a2a49",
  sidebarRowSelected: "#1a2a49",
  sidebarBorder: "#1e2c47",
  terminalBackground: "#0d1a30",
  terminalForeground: "#e6eef8",
  terminalScrollbar: "#22324f",
  terminalScrollbarHover: "#2d4064",
};

export const ELBO_THEME: ThemeDefinition = {
  id: ELBO_THEME_ID,
  label: "Elbo",
  appearance: "light",
  colors: LIGHT,
  variants: { dark: DARK },
};
