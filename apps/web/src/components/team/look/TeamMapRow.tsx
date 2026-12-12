// team-layer: Settings → Appearance → Map background (the Elbo theme's dotted world map). Glass
// hides the map, so while Glass shows, the row says so and offers to turn Glass off.
import { useTheme } from "~/hooks/useTheme";

import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import { setTeamMapBackground, useTeamMapBackground } from "./mapBackground";
import { setTeamGlass, useTeamGlassShown } from "./windowGlass";

export function TeamMapRow() {
  const { resolvedTheme } = useTheme();
  const on = useTeamMapBackground(resolvedTheme);
  const glassShown = useTeamGlassShown();
  return (
    <SettingsRow
      title="Map background"
      description={
        glassShown ? (
          <>
            Not shown while Glass is on.{" "}
            <button
              type="button"
              className="cursor-pointer font-medium text-primary underline underline-offset-2"
              onClick={() => setTeamGlass(false)}
            >
              Turn off Glass
            </button>
          </>
        ) : (
          `In the Elbo theme, a still dotted world map around the edges of the window. Dark and light keep their own choice; this sets ${resolvedTheme}. Off is plain and a little lighter on slow computers. This device only.`
        )
      }
      control={
        <Switch
          checked={on}
          disabled={glassShown}
          onCheckedChange={(checked) => setTeamMapBackground(resolvedTheme, checked)}
          aria-label="Map background"
        />
      }
    />
  );
}
