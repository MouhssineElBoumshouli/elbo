// team-layer: "needs you" notifications (a question, an approval, a limit reached, a teammate's
// choice) are on by default; finished chats stay a choice. Upstream keeps one switch for both and
// ships it off, so a person misses the moment a chat waits on them.
import {
  ensureClientSettingsHydrated,
  getClientSettings,
  updateClientSettings,
} from "~/hooks/useSettings";

import { deviceFlag } from "../deviceFlag";
import { teamNotifyAdoption } from "./teamNotify.logic";

export { alertPrior, teamShowsNotification } from "./teamNotify.logic";

const ADOPTED_KEY = "elbo:notify-default:v1";

/** "Also when a chat finishes": off unless the person had notifications on before (adoption). */
export const finishedChatNotifications = deviceFlag("elbo:notify-finished:v1", () => false);

export async function startTeamNotifyDefault(): Promise<void> {
  try {
    if (window.localStorage.getItem(ADOPTED_KEY) !== null) return;
    await ensureClientSettingsHydrated();
    const { patch, finishedOn } = teamNotifyAdoption(getClientSettings());
    if (patch !== null) await updateClientSettings(patch);
    finishedChatNotifications.set(finishedOn);
    window.localStorage.setItem(ADOPTED_KEY, "1");
  } catch {}
}
