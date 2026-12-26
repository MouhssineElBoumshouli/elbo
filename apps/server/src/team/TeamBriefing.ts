/**
 * The team briefing (fork-only, see team/DESIGN.md D4): a short block added to
 * an agent's runtime instructions when its project is in a team.
 *
 * Cursor, Grok and Antigravity add runtime instructions to every user message,
 * so the briefing holds only things that rarely change: the team, the member,
 * how to use the team tools, and where the rules are. Claims outlive the
 * turn: the team layer releases them when the work merges or the thread is
 * archived or deleted (`TeamClaimAutoRelease`). Live state (claims,
 * tasks, handoffs) comes only from the team tools.
 *
 * Adapters read it with {@link readTeamBriefing}. The team layer installs the
 * resolver at startup; without one, or outside a team, there is no briefing.
 *
 * @module TeamBriefing
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";

/** The briefing must stay within this many tokens, whatever the names are. */
export const TEAM_BRIEFING_TOKEN_BUDGET = 175; // team-layer: was 150 before team_ask_teammate

/** Longest team or member name shown; longer names are cut. */
export const TEAM_BRIEFING_MAX_NAME_LENGTH = 60;

export interface TeamBriefingInput {
  readonly teamName: string;
  readonly memberName: string;
  /** The rulebook, relative to the agent's working folder; null when the project has none. */
  readonly rulebookPath: string | null;
  /** The saved plan (.team/plan.md), relative to the working folder; null when there is none. */
  readonly planPath: string | null;
}

/** Where the project's rules and plan are, in one short line; empty when it has neither. */
function projectPointers(input: Pick<TeamBriefingInput, "rulebookPath" | "planPath">) {
  if (input.rulebookPath !== null && input.planPath !== null) {
    return [`Read ${input.rulebookPath} first, and plan.md beside it before big changes.`];
  }
  if (input.planPath !== null) return [`Read ${input.planPath} before big changes.`];
  if (input.rulebookPath !== null) {
    return [`Project rules are in ${input.rulebookPath}; read it before your first change.`];
  }
  return [];
}

/** One line, no tag or quote characters, cut to a fixed length. */
export function toBriefingName(value: string): string {
  const clean = value
    .replaceAll(/[<>"`]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();
  return clean.length <= TEAM_BRIEFING_MAX_NAME_LENGTH
    ? clean
    : `${clean.slice(0, TEAM_BRIEFING_MAX_NAME_LENGTH - 1).trimEnd()}…`;
}

export function renderTeamBriefing(input: TeamBriefingInput): string {
  return [
    "<team_context>",
    `This project is in team "${toBriefingName(input.teamName)}". You are "${toBriefingName(input.memberName)}".`,
    // Status once per chat: before every edit it cost a model round trip each time (2026-12-03).
    // "even a small one": a live Claude run skipped the calls for a two-line edit.
    "Call team_status once per chat; before any edit, even a small one, team_plan the files you will change.",
    "Follow team_plan's answer; it may wait for the user.",
    // "only": Codex gets this every turn and read "when you finish or stop" as every turn end.
    "Write a team_handoff only after editing files or if the user stops work partway; keep claims unless the user drops it.",
    // team-layer: PROJECTS_PLAN.md slice 4.
    "To ask a teammate (the user writes @Name), use team_ask_teammate; the answer returns here.",
    ...projectPointers(input),
    "Code is the truth; team notes can be out of date.",
    "</team_context>",
  ].join("\n");
}

/**
 * The briefing of a project with no team (team/state/SoloTeam.ts): notes between the person's
 * own chats, kept on this computer, and the project's rules and plan when it has them.
 */
export function renderSoloBriefing(
  input: Pick<TeamBriefingInput, "rulebookPath" | "planPath">,
): string {
  return [
    "<project_memory>",
    "This app keeps notes between this user's chats, on this computer only.",
    // No team call before edits: with no teammates, team_plan cost a model round trip per edit
    // (a solo edit turn took twice upstream's, 2026-12-03). Automatic notes record each chat's files.
    ...projectPointers(input),
    "When the user asks about earlier work, use team_memory_search. Code is the truth; notes can be out of date.",
    "</project_memory>",
  ].join("\n");
}

/**
 * Added after the briefing of a project's coordinator chat (PROJECTS_PLAN.md slice 2). Some
 * providers get it every turn, so it stays near 110 words. The tool and parameter names it uses
 * are checked against the toolkits in TeamBriefing.test.ts.
 */
export const COORDINATOR_ROLE = [
  "<coordinator_role>",
  "You coordinate this project's parts. You don't build them yourself.",
  "- team_parts lists the parts: who has each, where it stands, and how to start the ones not started.",
  "- To start a part, once the user agrees: t3_thread_launch with the part's title, its startMessage as message and team_parts' startIn as workspaceStrategy, then team_assign_part with its taskId and the new threadId.",
  "- Don't start a part that needs another part not merged yet.",
  "- Report in plain words, without jargon: what is done, what is in progress and by whom, what waits on someone, and what you would start next.",
  "- With no parts yet, say so and suggest making a plan on the project page.",
  "</coordinator_role>",
].join("\n");

export const withCoordinatorRole = (briefing: string) => `${briefing}\n${COORDINATOR_ROLE}`;

/** Resolves a thread's briefing. Never fails; `undefined` means no briefing. */
export type TeamBriefingResolver = (threadId: ThreadId) => Effect.Effect<string | undefined>;

let installedResolver: TeamBriefingResolver | undefined;

/** Installs the resolver and returns a function that removes it again. */
export function installTeamBriefingResolver(resolver: TeamBriefingResolver): () => void {
  installedResolver = resolver;
  return () => {
    if (installedResolver === resolver) installedResolver = undefined;
  };
}

/** The briefing for this thread, or `undefined` when its project is not in a team. */
export function readTeamBriefing(threadId: ThreadId): Effect.Effect<string | undefined> {
  return Effect.suspend(() => installedResolver?.(threadId) ?? Effect.undefined);
}
