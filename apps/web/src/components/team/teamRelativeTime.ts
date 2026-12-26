import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { mSource } from "gt-react";

/** "5m ago" in English, as the team screens are written in English only. */
export const teamRelativeTime = (isoDate: string): string =>
  formatRelativeTimeLabel(isoDate, mSource);
