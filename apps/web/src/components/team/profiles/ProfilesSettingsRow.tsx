// team-layer: Settings → Appearance → Profiles: the way back to the set-up after its offer in the
// sidebar was hidden.
import { useClientSettings } from "~/hooks/useSettings";

import { SettingsRow } from "../../settings/settingsLayout";
import { useCloseAppModal } from "../../sidebar/mainAppLocation";
import { Button } from "../../ui/button";
import { useProfileDialog } from "./profileStore";

export function ProfilesSettingsRow() {
  const closeSettings = useCloseAppModal();
  const show = useProfileDialog((store) => store.show);
  const count = useClientSettings((settings) => settings.sidebarProfiles.profiles.length);
  return (
    <SettingsRow
      title="Profiles"
      description="Split your chats into parts of your life, such as School and Personal. Only organizes the sidebar. This device only."
      control={
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            // The sidebar draws the dialog, next to the chats it sorts.
            show({ kind: "sort" });
            void closeSettings();
          }}
        >
          {count === 0 ? "Set up profiles" : "Sort chats"}
        </Button>
      }
    />
  );
}
