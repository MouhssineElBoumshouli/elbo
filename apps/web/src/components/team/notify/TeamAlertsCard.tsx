// team-layer: the one-time ask about alerts, at the bottom of the sidebar once a chat is open. It
// waits there until answered and never covers the chat, where the AI's first answer appears.
import { useParams } from "@tanstack/react-router";
import { BellIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { getClientSettings, updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { hasDesktopNotifications } from "~/threadNotifications";

import { Button } from "../../ui/button";
import { withoutAlerts } from "./teamNotify.logic";
import { allowAlerts } from "./teamNotifyAsk";

const ASKED_KEY = "elbo:notify-asked:v1";
const listeners = new Set<() => void>();

const wasAsked = () => {
  try {
    return window.localStorage.getItem(ASKED_KEY) !== null;
  } catch {
    return true;
  }
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const answer = () => {
  try {
    window.localStorage.setItem(ASKED_KEY, "1");
  } catch {}
  for (const listener of listeners) listener();
};

export function TeamAlertsCard() {
  const asked = useSyncExternalStore(subscribe, wasAsked, () => true);
  const enabled = useClientSettings((settings) =>
    hasDesktopNotifications(settings.notificationMode),
  );
  const inChat = useParams({ strict: false, select: (params) => "threadId" in params });
  if (asked || !enabled || !inChat) return null;
  return (
    <section
      aria-label="Alerts"
      className="flex flex-col gap-2 rounded-lg border border-sidebar-border bg-background p-3"
    >
      <p className="flex items-start gap-2 text-xs text-foreground">
        <BellIcon aria-hidden className="mt-px size-3.5 shrink-0 text-muted-foreground" />
        Get an alert when a chat needs you?
      </p>
      <div className="flex gap-1.5">
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            answer();
            void allowAlerts();
          }}
        >
          Allow alerts
        </Button>
        <Button
          size="xs"
          variant="ghost-muted"
          onClick={() => {
            answer();
            void updateClientSettings({
              notificationMode: withoutAlerts(getClientSettings().notificationMode),
            });
          }}
        >
          Not now
        </Button>
      </div>
    </section>
  );
}
