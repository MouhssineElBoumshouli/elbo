// team-layer: Settings → Appearance → Map background, per device and per appearance: off by default
// for a clean studio workspace; users can still opt in per appearance in Settings → Appearance.
import type { ThemeAppearance } from "@t3tools/shared/themePalettes";

import { deviceFlag } from "../deviceFlag";

const flags = {
  dark: deviceFlag("elbo:map-background:dark:v2", () => false),
  light: deviceFlag("elbo:map-background:light:v2", () => false),
} satisfies Record<ThemeAppearance, ReturnType<typeof deviceFlag>>;

export const setTeamMapBackground = (appearance: ThemeAppearance, on: boolean): void =>
  flags[appearance].set(on);
export const useTeamMapBackground = (appearance: ThemeAppearance): boolean =>
  flags[appearance].use();

export function startTeamMapBackground(): void {
  const root = document.documentElement;
  const sync = () => {
    root.dataset.teamMapDark = flags.dark.read() ? "on" : "off";
    root.dataset.teamMapLight = flags.light.read() ? "on" : "off";
  };
  flags.dark.subscribe(sync);
  flags.light.subscribe(sync);
  sync();
}
