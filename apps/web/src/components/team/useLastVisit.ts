// team-layer: when this person last opened the project's Team home / Today, for its "since" line.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import * as Schema from "effect/Schema";
import { useEffect, useState } from "react";

import { getLocalStorageItem, setLocalStorageItem } from "~/hooks/useLocalStorage";

const lastVisitKey = (environmentId: EnvironmentId, projectId: ProjectId) =>
  `t3code:team-home:last-visit:v1:${environmentId}:${projectId}`;

/** The previous visit to this project's page, read once; this visit is saved for the next. */
export function useLastVisit(environmentId: EnvironmentId, projectId: ProjectId) {
  const key = lastVisitKey(environmentId, projectId);
  const [visit] = useState(() => {
    const now = new Date().toISOString();
    try {
      return { now, last: getLocalStorageItem(key, Schema.String) };
    } catch {
      return { now, last: null };
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- records this visit in localStorage for the next one's "since" line.
  useEffect(() => {
    try {
      setLocalStorageItem(key, visit.now, Schema.String);
    } catch {
      // A blocked storage only costs the next visit its "since" line.
    }
  }, [key, visit.now]);
  return visit;
}
