// team-layer: Elbo is the default theme. Once per device (team/mockups/slice3/README.md), a theme
// that is only Classic because it was the default moves to Elbo; a picked one stays (themeDefault.ts).
// Runs before the environment's default theme, so a theme set on the server still wins.
import { ELBO_THEME_ID } from "@t3tools/shared/teamTheme";

import { readThemeHalvesRaw, setTheme } from "../../../hooks/useTheme";
import { themeWasPicked } from "./themeDefault";

const MOVED_KEY = "elbo:theme-default:v2";
const FIRST_ADOPTION_KEY = "elbo:theme-adopted:v1";
const THEME_KEY = "t3code:theme";

export function startElboThemeAdoption(): void {
  try {
    const storage = window.localStorage;
    if (storage.getItem(MOVED_KEY) !== null) return;
    const picked = themeWasPicked({
      theme: storage.getItem(THEME_KEY),
      halves: readThemeHalvesRaw(),
      adoptedBefore: storage.getItem(FIRST_ADOPTION_KEY) !== null,
    });
    // setTheme keeps the current light/dark mode, so a fresh install still follows the OS.
    if (!picked && !setTheme(ELBO_THEME_ID)) return;
    storage.setItem(MOVED_KEY, "1");
  } catch {}
}
