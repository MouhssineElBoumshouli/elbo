// team-layer: the one-time ask, the first time a chat opens (not over Welcome): what the alerts
// are for, and "Allow alerts", which asks the system and shows one sample so the person sees
// where they appear. A browser asks for permission here; the desktop app shows the sample.
import { getClientSettings } from "~/hooks/useSettings";
import { isWindowsPlatform } from "~/lib/utils";
import type { AppRouter } from "~/router";
import { hasDesktopNotifications } from "~/threadNotifications";

import { toastManager } from "../../ui/toast";

const ASKED_KEY = "elbo:notify-asked:v1";

async function allowAlerts(): Promise<void> {
  if (typeof Notification === "undefined") return;
  const permission =
    Notification.permission === "default"
      ? await Notification.requestPermission().catch(() => "denied" as const)
      : Notification.permission;
  if (permission !== "granted") {
    toastManager.add({
      type: "warning",
      title: "Alerts are blocked",
      description: "Allow them for Elbo in your system or browser settings, then try again.",
    });
    return;
  }
  try {
    const sample = new Notification("Alerts are on", {
      body: "This is how Elbo tells you a chat needs you. Click an alert to open its chat.",
      silent: true,
    });
    sample.addEventListener("click", () => sample.close());
  } catch {}
}

export function startTeamNotifyAsk(router: AppRouter): void {
  const ask = () => {
    try {
      if (window.localStorage.getItem(ASKED_KEY) !== null) return;
      const params = (router.state.matches.at(-1)?.params ?? {}) as { threadId?: string };
      if (params.threadId === undefined) return;
      if (!hasDesktopNotifications(getClientSettings().notificationMode)) return;
      window.localStorage.setItem(ASKED_KEY, "1");
      const where = isWindowsPlatform(navigator.platform)
        ? "They show at the bottom right."
        : "They show in your system's notifications.";
      const toastId = toastManager.add({
        type: "info",
        timeout: 0,
        title: "Elbo will tell you when a chat needs you",
        description: `A question, an approval, a limit or a teammate's choice. ${where} Click one to open the chat.`,
        actionProps: {
          children: "Allow alerts",
          onClick: () => {
            toastManager.close(toastId);
            void allowAlerts();
          },
        },
      });
    } catch {}
  };
  router.subscribe("onResolved", ask);
}
