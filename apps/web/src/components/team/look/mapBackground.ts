// team-layer: Settings → Appearance → Map background, per device and per appearance: on by default
// in dark, off in light. Both choices sit on <html data-team-map-dark|light="on|off">, so navy.css
// follows a theme switch with no listener here; off paints plain navy without the map's cost.
import type { ThemeAppearance } from "@t3tools/shared/themePalettes";

import { deviceFlag } from "../deviceFlag";

const flags = {
  dark: deviceFlag("elbo:map-background:dark:v1", () => true),
  light: deviceFlag("elbo:map-background:light:v1", () => false),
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
