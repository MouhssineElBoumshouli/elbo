// team-layer: which chats wait for the person. A chat's own state does not hold team cards, so
// everything that marks or counts waiting chats asks here.
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { EMPTY_TEAM_FEED_STATE } from "@t3tools/contracts/teamFeed";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { useQuietThreadShells } from "~/state/entities";
import { teamAwaitsUser, teamFeed } from "~/state/teamFeed";
import { environmentThreadShells } from "~/state/threads";

import { attentionReason } from "./attention";

const SEPARATOR = "\n";
const keyOf = (thread: Pick<EnvironmentThreadShell, "environmentId" | "id">) =>
  `${thread.environmentId}/${thread.id}`;

/** One string, so the lists are drawn again only when a card starts or stops waiting. */
const teamWaitingKeys = Atom.make((get) => {
  const shells = get(environmentThreadShells.threadShellsAtom);
  const cards = new Map(
    [...new Set(shells.map((shell) => shell.environmentId))].map((environmentId) => [
      environmentId,
      AsyncResult.getOrElse(
        get(teamFeed.feed({ environmentId, input: {} })),
        () => EMPTY_TEAM_FEED_STATE,
      ).threadCards,
    ]),
  );
  return shells
    .filter(
      (shell) =>
        shell.archivedAt === null &&
        teamAwaitsUser(
          cards.get(shell.environmentId)?.get(shell.id),
          shell.latestRun?.runId ?? null,
        ),
    )
    .map(keyOf)
    .join(SEPARATOR);
});

export function useAttention(): (thread: EnvironmentThreadShell) => string | null {
  const waiting = new Set(useAtomValue(teamWaitingKeys).split(SEPARATOR));
  return (thread) => attentionReason(thread) ?? (waiting.has(keyOf(thread)) ? "Team" : null);
}

/** How many chats wait, on every connected computer. A subagent's question counts at its parent. */
export function useWaitingChatCount(): number {
  const attention = useAttention();
  return useQuietThreadShells().filter(
    (thread) => thread.lineage.relationshipToParent !== "subagent" && attention(thread) !== null,
  ).length;
}
