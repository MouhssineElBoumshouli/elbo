// team-layer: how recently a teammate's app was open, in words.
import { TEAM_PRESENCE_MINUTES } from "@t3tools/contracts";

import { formatRelativeTimeLabel } from "~/timestampFormat";

const HERE_MS = (TEAM_PRESENCE_MINUTES + 3) * 60_000;

export const seenText = (lastSeenAt: string, now = Date.now()) =>
  now - Date.parse(lastSeenAt) < HERE_MS
    ? "here now"
    : `seen ${formatRelativeTimeLabel(lastSeenAt)}`;
