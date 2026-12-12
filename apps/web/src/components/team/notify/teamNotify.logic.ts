// team-layer: the notification rules, pure (teamNotify.ts applies them).
import type { ClientSettings } from "@t3tools/contracts/settings";

/** Upstream notifies both kinds through one mode; Elbo shows a finished chat only when asked. */
export const teamShowsNotification = (kind: "input" | "completion", finishedOn: boolean) =>
  kind === "input" || finishedOn;

/** Once per device: notifications on. Whoever already had them on keeps finished chats too. */
export function teamNotifyAdoption(
  settings: Pick<ClientSettings, "notificationMode" | "inAppNotificationsEnabled">,
): {
  readonly patch: Partial<ClientSettings> | null;
  readonly finishedOn: boolean;
} {
  if (settings.notificationMode !== "off") return { patch: null, finishedOn: true };
  return {
    patch: { notificationMode: "notifications", inAppNotificationsEnabled: true },
    finishedOn: false,
  };
}
