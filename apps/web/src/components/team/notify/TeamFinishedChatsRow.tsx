// team-layer: Settings → General → Notifications: finished chats are a choice; "needs you" is on.
import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";

import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import { finishedChatNotifications } from "./teamNotify";

export function TeamFinishedChatsRow() {
  const chosen = finishedChatNotifications.use();
  // Upstream's "Only when a thread needs you" silences finished chats too, so both must agree.
  const onlyWhenNeeded = useClientSettings((settings) => settings.notificationsOnlyWhenNeeded);
  return (
    <SettingsRow
      title="Also when a chat finishes"
      description="An alert each time a chat is done. Off by default: alerts for chats that need you come either way."
      control={
        <Switch
          checked={chosen && !onlyWhenNeeded}
          onCheckedChange={(on) => {
            finishedChatNotifications.set(on);
            if (on && onlyWhenNeeded)
              void updateClientSettings({ notificationsOnlyWhenNeeded: false });
          }}
          aria-label="Also when a chat finishes"
        />
      }
    />
  );
}
