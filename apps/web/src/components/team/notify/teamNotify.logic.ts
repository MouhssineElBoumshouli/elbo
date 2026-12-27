// team-layer: the notification rules, pure (teamNotify.ts applies them).
import type { ClientSettings, NotificationMode } from "@t3tools/contracts/settings";

/** Upstream notifies both kinds through one mode; Elbo shows a finished chat only when asked. */
export const teamShowsNotification = (kind: "input" | "completion", finishedOn: boolean) =>
  kind === "input" || finishedOn;

/**
 * Chats arrive before the team feed, so a card that was already waiting when Elbo started looks
 * like it just appeared. Such a chat counts as first seen, which never alerts.
 */
export const alertPrior = <State>(
  prior: State | undefined,
  card: { readonly waits: boolean; readonly feedJustArrived: boolean },
): State | undefined => (card.waits && card.feedJustArrived ? undefined : prior);

/** "Not now" to alerts: a sound the person chose stays. */
export const withoutAlerts = (mode: NotificationMode): NotificationMode =>
  mode === "notifications-and-sound" || mode === "sound" ? "sound" : "off";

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
