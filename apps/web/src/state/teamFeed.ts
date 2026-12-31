// team-layer: the team feed for the web client (team/UI_PLAN.md slice 0).
import { createTeamFeedAtoms } from "@t3tools/client-runtime/state/teamFeed";
import { type TeamCardRow, teamCardRows } from "@t3tools/client-runtime/work-log/team-cards";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { countOpenTeamChoices, type TeamCardEntry } from "@t3tools/contracts/teamCards";
import {
  EMPTY_TEAM_FEED_STATE,
  type TeamFeedState,
  type TeamFeedTeam,
} from "@t3tools/contracts/teamFeed";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type * as AtomRegistry from "effect/reactivity/AtomRegistry";

import { connectionAtomRuntime } from "../connection/runtime";
import { useEnvironmentQuery } from "./query";

export const teamFeed = createTeamFeedAtoms(connectionAtomRuntime);

const useTeamFeedQuery = (environmentId: EnvironmentId | null) =>
  useEnvironmentQuery(environmentId === null ? null : teamFeed.feed({ environmentId, input: {} }));

function useTeamFeedState(environmentId: EnvironmentId | null): TeamFeedState {
  return useTeamFeedQuery(environmentId).data ?? EMPTY_TEAM_FEED_STATE;
}

/** Whether it is still unknown which projects have a team. A server that cannot say has none. */
export function useTeamFeedLoading(environmentId: EnvironmentId | null): boolean {
  const query = useTeamFeedQuery(environmentId);
  return query.data === null && query.error === null;
}

/** Every team and solo project the environment has open, kept current by the server. */
export function useTeamFeed(environmentId: EnvironmentId | null): ReadonlyArray<TeamFeedTeam> {
  return useTeamFeedState(environmentId).teams;
}

const NO_CARDS: ReadonlyArray<TeamCardRow> = [];

/** One chat's team cards (V2_PORT_PLAN.md D1), oldest first; recomputed only when they change. */
export function useTeamThreadCards(
  environmentId: EnvironmentId | null,
  threadId: ThreadId | null,
): ReadonlyArray<TeamCardRow> {
  const entries = useTeamFeedState(environmentId).threadCards.get(threadId ?? "");
  return entries === undefined ? NO_CARDS : teamCardRows(entries);
}

/** Every chat's card records on one environment, by thread id. */
export function useTeamThreadCardsByThread(
  environmentId: EnvironmentId | null,
): TeamFeedState["threadCards"] {
  return useTeamFeedState(environmentId).threadCards;
}

/**
 * Whether one of the chat's warning cards waits on the user (D4): the chat
 * then counts as awaiting input, like a pending question.
 */
export function teamAwaitsUser(
  entries: ReadonlyArray<TeamCardEntry> | undefined,
  latestRunId: string | null,
): boolean {
  return entries !== undefined && countOpenTeamChoices(entries, latestRunId) > 0;
}

export function useTeamAwaitsUser(
  environmentId: EnvironmentId | null,
  threadId: ThreadId,
  latestRunId: string | null,
): boolean {
  const entries = useTeamThreadCardsByThread(environmentId).get(threadId);
  return teamAwaitsUser(entries, latestRunId);
}

const teamFeedAtom = (environmentId: EnvironmentId) => teamFeed.feed({ environmentId, input: {} });

/** One environment's card records, by thread id, for code outside React (the notification service). */
export function readTeamThreadCards(
  registry: AtomRegistry.AtomRegistry,
  environmentId: EnvironmentId,
): TeamFeedState["threadCards"] {
  return AsyncResult.getOrElse(
    registry.get(teamFeedAtom(environmentId)),
    () => EMPTY_TEAM_FEED_STATE,
  ).threadCards;
}

/** Whether the server has sent this environment's feed yet; until then it reads as empty. */
export const teamFeedArrived = (
  registry: AtomRegistry.AtomRegistry,
  environmentId: EnvironmentId,
): boolean => Option.isSome(AsyncResult.value(registry.get(teamFeedAtom(environmentId))));

/** One environment's teams as last pushed, for menus built outside render. */
export function readTeamFeedTeams(
  registry: AtomRegistry.AtomRegistry,
  environmentId: EnvironmentId,
): ReadonlyArray<TeamFeedTeam> {
  return AsyncResult.getOrElse(
    registry.get(teamFeedAtom(environmentId)),
    () => EMPTY_TEAM_FEED_STATE,
  ).teams;
}

/** Keeps the environment's feed open and calls `onChange` on each push; returns the unsubscribe. */
export function subscribeTeamThreadCards(
  registry: AtomRegistry.AtomRegistry,
  environmentId: EnvironmentId,
  onChange: () => void,
): () => void {
  return registry.subscribe(teamFeedAtom(environmentId), onChange);
}
