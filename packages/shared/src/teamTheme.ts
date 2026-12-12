// team-layer: Elbo's light and dark theme (team/mockups/slice3/README.md). Type, corners and the
// chat card live in the web app's elbo.css. No value import from themePalettes.ts: web lists this
// theme next to those, and mobile has no generated styles for it (web and desktop only).
import type { ThemeColors, ThemeDefinition } from "./themePalettes.ts";

export const ELBO_THEME_ID = "elbo";

/**
 * Elbo's restrained studio indigo accent (Radix/Linear scale): primary CTAs, focus rings,
 * active indicators. Change it here and in apps/web/index.html's boot copy (themeBoot.test.ts
 * keeps them in sync). Every grey below is clean neutral-slate so surfaces never feel washed out.
 */
const ELBO_ACCENT = { light: "#4f46e5", dark: "#6366f1" } as const;
/**
 * Links and accented text: high-contrast indigo in both modes (8.0:1 on white light canvas;
 * 6.8:1 on obsidian dark canvas). CSS reads it as update-foreground (elbo.css).
 */
const ELBO_ACCENT_TEXT = { light: "#4338ca", dark: "#818cf8" } as const;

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

// Light: crisp studio neutral surfaces with hairline borders (Linear / Claude Light inspired).
const LIGHT_CANVAS = "#ffffff";
const LIGHT: ThemeColors = {
  ...accentColors(ELBO_ACCENT.light, ELBO_ACCENT_TEXT.light, LIGHT_CANVAS),
  searchMatchBackground: "#ffde8b",
  searchMatchForeground: "#21180a",
  searchMatchActiveBackground: "#eea52b",
  searchMatchActiveForeground: "#21180a",
  canvas: LIGHT_CANVAS,
  chrome: "#f5f6f8",
  toolbar: "#ffffff",
  toolbarForeground: "#111318",
  toolbarBorder: "#e5e7ec",
  toolbarControl: "#ffffff",
  toolbarControlForeground: "#111318",
  toolbarControlHover: "#f1f3f6",
  surface: "#ffffff",
  surfaceRaised: "#f9fafb",
  surfaceOverlay: "#ffffff",
  text: "#111318",
  textMuted: "#5a6070",
  border: "#e5e7ec",
  input: "#d5d9e2",
  secondary: "#f1f3f6",
  secondaryForeground: "#111318",
  muted: "#f1f3f6",
  mutedForeground: "#5a6070",
  placeholder: "#777e8f",
  secondaryLabel: "#5a6070",
  iconMuted: "#646b7c",
  error: "#dc2626",
  errorForeground: "#b91c1c",
  errorSurface: "#fef2f2",
  warning: "#d97706",
  warningForeground: "#b45309",
  warningSurface: "#fffbeb",
  messageForeground: "#111318",
  codeBackground: "#f7f8fa",
  codeForeground: "#111318",
  sidebar: "#f7f8fa",
  sidebarForeground: "#111318",
  sidebarMutedForeground: "#5a6070",
  sidebarControlSurface: "#eceff4",
  sidebarRowHover: "#eceff4",
  sidebarRowActive: "#e6e9f0",
  sidebarRowSelected: "#e6e9f0",
  sidebarBorder: "#e5e7ec",
  terminalBackground: "#f7f8fa",
  terminalForeground: "#111318",
  terminalScrollbar: "#d5d9e2",
  terminalScrollbarHover: "#bcc2cf",
};

// Dark: precision obsidian/graphite surfaces with crisp hairlines (Linear / Antigravity inspired).
const DARK_CANVAS = "#111216";
const DARK: ThemeColors = {
  ...accentColors(ELBO_ACCENT.dark, ELBO_ACCENT_TEXT.dark, DARK_CANVAS),
  searchMatchBackground: "#8c6c1f",
  searchMatchForeground: "#f5f5f5",
  searchMatchActiveBackground: "#eea52b",
  searchMatchActiveForeground: "#21180a",
  canvas: DARK_CANVAS,
  chrome: "#0c0d10",
  toolbar: DARK_CANVAS,
  toolbarForeground: "#edeff5",
  toolbarBorder: "#23262f",
  toolbarControl: "#191b22",
  toolbarControlForeground: "#edeff5",
  toolbarControlHover: "#22252e",
  surface: "#16181d",
  surfaceRaised: "#1c1f26",
  surfaceOverlay: "#1c1f26",
  text: "#edeff5",
  textMuted: "#8e95a6",
  border: "#23262f",
  input: "#2c303b",
  secondary: "#1b1d24",
  secondaryForeground: "#edeff5",
  muted: "#1b1d24",
  mutedForeground: "#8e95a6",
  placeholder: "#6d7485",
  secondaryLabel: "#8e95a6",
  iconMuted: "#7f8698",
  error: "#ef4444",
  errorForeground: "#f87171",
  errorSurface: "#2a1418",
  warning: "#f59e0b",
  warningForeground: "#fbbf24",
  warningSurface: "#282012",
  messageForeground: "#edeff5",
  codeBackground: "#0c0d10",
  codeForeground: "#edeff5",
  sidebar: "#0e0f13",
  sidebarForeground: "#edeff5",
  sidebarMutedForeground: "#8e95a6",
  sidebarControlSurface: "#191b22",
  sidebarRowHover: "#171920",
  sidebarRowActive: "#1d2029",
  sidebarRowSelected: "#1d2029",
  sidebarBorder: "#1e2028",
  terminalBackground: "#0c0d10",
  terminalForeground: "#edeff5",
  terminalScrollbar: "#262a34",
  terminalScrollbarHover: "#353a47",
};

export const ELBO_THEME: ThemeDefinition = {
  id: ELBO_THEME_ID,
  label: "Elbo",
  appearance: "light",
  colors: LIGHT,
  variants: { dark: DARK },
};
