// team-layer: Render math is on by default since Beta .16, but client settings are saved whole, so
// any install that saved a setting under an older build still holds upstream's old "off". Once per
// device, that saved off moves to on; a choice made after this runs is kept.
import {
  ensureClientSettingsHydrated,
  getClientSettings,
  updateClientSettings,
} from "~/hooks/useSettings";

const MOVED_KEY = "elbo:math-default:v1";

export async function startElboMathDefault(): Promise<void> {
  try {
    if (window.localStorage.getItem(MOVED_KEY) !== null) return;
    await ensureClientSettingsHydrated();
    if (!getClientSettings().mathRenderingEnabled) {
      await updateClientSettings({ mathRenderingEnabled: true });
    }
    window.localStorage.setItem(MOVED_KEY, "1");
  } catch {}
}
