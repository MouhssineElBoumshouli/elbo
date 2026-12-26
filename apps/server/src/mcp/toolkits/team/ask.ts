/**
 * `team_ask_teammate` (team/PROJECTS_PLAN.md slice 4): a chat's AI asks one teammate a question
 * for its user. The question goes as a note to that person, marked with the chat's title; this
 * computer remembers which chat asked (TeamChatQuestions), and the first reply comes back there.
 * Who is meant, and the refusals, are pure; `askToolFor` is the thin shell `handlers.ts` mounts.
 */
import type { TeamMember, TeamMemberId } from "@t3tools/contracts/team";
import { TEAM_NOTE_LIMITS, TEAM_NOTE_QUESTION_TITLE_MAX } from "@t3tools/contracts/teamNotes";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import type * as Orchestrator from "../../../orchestration-v2/Orchestrator.ts";
import type * as TeamChatQuestions from "../../../team/projects/TeamChatQuestions.ts";
import type * as TeamService from "../../../team/TeamService.ts";
import type { TeamAskTeammateResult } from "./askTool.ts";
import { fromService, type TeamContext } from "./resolve.ts";
import { TeamToolError, TeamToolFailedError } from "./toolBase.ts";

type Refused = { readonly refused: string };

const ASK_SOLO_REFUSAL =
  "There are no teammates in a solo project. Tell the user this project is not shared with a team.";

const fold = (text: string) => text.replace(/\s+/gu, " ").trim().toLowerCase();

const teammatesLine = (others: ReadonlyArray<TeamMember>) =>
  others.length === 0
    ? "This team has no other members yet."
    : `Teammates: ${others.map((member) => member.displayName).join(", ")}.`;

/**
 * The teammate `to` names: their login or display name, any case, with or without a leading "@".
 * When nobody matches exactly, a display name's first word counts ("Sara" for "Sara Ali").
 */
export function matchTeammate(
  to: string,
  members: ReadonlyArray<TeamMember>,
  me: TeamMemberId,
): { readonly member: TeamMember } | Refused {
  const wanted = fold(to.replace(/^\s*@+/u, ""));
  const others = members.filter((member) => member.memberId !== me);
  if (wanted === "") return { refused: `Name the teammate to ask. ${teammatesLine(others)}` };
  const exact = members.filter(
    (member) => fold(member.memberId) === wanted || fold(member.displayName) === wanted,
  );
  const found =
    exact.length > 0
      ? exact
      : members.filter((member) => fold(member.displayName).split(" ")[0] === wanted);
  if (found.length === 1 && found[0]!.memberId === me) {
    return { refused: `That is the user themself. Ask a teammate. ${teammatesLine(others)}` };
  }
  const matched = found.filter((member) => member.memberId !== me);
  if (matched.length === 1) return { member: matched[0]! };
  if (matched.length > 1) {
    return {
      refused: `"${to.trim()}" could be ${matched.map((member) => `${member.displayName} (${member.memberId})`).join(" or ")}. Ask the user which one, then pass their login.`,
    };
  }
  return { refused: `No teammate called "${to.trim()}". ${teammatesLine(others)}` };
}

export function checkQuestion(question: string): { readonly question: string } | Refused {
  const text = question.trim();
  if (text === "") return { refused: "Write the question to ask." };
  if (text.length > TEAM_NOTE_LIMITS.text) {
    return {
      refused: `The question is ${text.length} characters; keep it under ${TEAM_NOTE_LIMITS.text}.`,
    };
  }
  return { question: text };
}

/** The asking chat's title as the teammate sees it: one line, cut. */
export function questionChatTitle(title: string): string {
  const line = title.replace(/\s+/gu, " ").trim();
  if (line === "") return "Untitled chat";
  return line.length <= TEAM_NOTE_QUESTION_TITLE_MAX
    ? line
    : `${line.slice(0, TEAM_NOTE_QUESTION_TITLE_MAX - 1).trimEnd()}…`;
}

const askedMessage = (name: string) =>
  `Asked ${name}. Their answer will arrive as a new message in this chat, possibly much later. Carry on with anything that doesn't need it, or tell the user you're waiting for ${name}.`;

export const askToolFor = (deps: {
  readonly teams: TeamService.TeamService["Service"];
  readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
  readonly chatQuestions: TeamChatQuestions.TeamChatQuestions["Service"];
}) =>
  Effect.fn("TeamTools.askTeammate")(function* (
    context: TeamContext,
    input: { readonly to: string; readonly question: string },
  ) {
    if (context.solo) return yield* new TeamToolError({ detail: ASK_SOLO_REFUSAL });
    const teamId = context.teamFile.teamId;
    const members = yield* deps.teams.listMembers(teamId).pipe(Effect.mapError(fromService("ask")));
    const matched = matchTeammate(input.to, members, context.member.memberId);
    if ("refused" in matched) return yield* new TeamToolError({ detail: matched.refused });
    const checked = checkQuestion(input.question);
    if ("refused" in checked) return yield* new TeamToolError({ detail: checked.refused });
    const shell = yield* deps.orchestrator
      .getThreadShell(context.thread.threadId)
      .pipe(Effect.mapError((cause) => new TeamToolFailedError({ operation: "ask", cause })));
    const { member } = matched;
    const note = yield* deps.teams
      .writeNote({
        teamId,
        memberId: context.member.memberId,
        to: member.memberId,
        text: checked.question,
        forAgents: false,
        question: { chatTitle: questionChatTitle(shell?.title ?? "") },
      })
      .pipe(Effect.mapError(fromService("ask")));
    yield* deps.chatQuestions.record(note.noteId, {
      teamId,
      threadId: context.thread.threadId,
      to: member.memberId,
      toName: member.displayName,
      question: checked.question,
      askedAt: DateTime.formatIso(yield* DateTime.now),
    });
    return { message: askedMessage(member.displayName) } satisfies TeamAskTeammateResult;
  });
