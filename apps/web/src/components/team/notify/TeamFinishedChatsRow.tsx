// team-layer: Settings → General → Notifications: finished chats are a choice; "needs you" is on.
import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import { finishedChatNotifications } from "./teamNotify";

export function TeamFinishedChatsRow() {
  const on = finishedChatNotifications.use();
  return (
    <SettingsRow
      title="Also when a chat finishes"
      description="An alert each time a chat is done. Off by default: alerts for chats that need you come either way."
      control={
        <Switch
          checked={on}
          onCheckedChange={finishedChatNotifications.set}
          aria-label="Also when a chat finishes"
        />
      }
    />
  );
}
