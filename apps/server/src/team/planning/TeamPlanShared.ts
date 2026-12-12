// team-layer: a plan shared with the team (team/PLANNING_FEATURE_PLAN.md slice 6). Each proposed
// decision is a Note; members vote, push back on their own AI, and the decider decides. Deciding
// writes the decision file and its rule on the decider's server; the votes travel as Note acts.
import {
  type TeamId,
  type TeamMember,
  type TeamNote,
  type TeamNoteAct,
  type TeamNoteDecision,
  type TeamPlanActInput,
  TeamPlanningError,
  TEAM_DECISIONS_DIRECTORY_NAME,
  TEAM_DIRECTORY_NAME,
  TEAM_RULEBOOK_FILE_NAME,
  pushBackOutcome,
  teamDecisionActProblem,
  teamDecisionState,
} from "@t3tools/contracts";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as ProjectService from "../../project/ProjectService.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import { findTeamFile, TEAM_RULEBOOK_TEMPLATE } from "../TeamProjectFiles.ts";
import { TeamService } from "../TeamService.ts";
import { AGENTS_FILE } from "./planAgentFiles.ts";
import { PlanBrief } from "./planBrief.ts";
import { pickPlanSeats } from "./planRun.ts";
import { PLAN_DATA_FILE } from "./planSave.ts";
import { PlanResult, type DecisionRecord } from "./planSchemas.ts";
import { findPlanDecisionFile, sameText } from "./planSaveDecisions.ts";
import { decidedDecisionFile, rulesFromDecisionFiles, withPlanRules } from "./planShareFiles.ts";
import { makePlanTurns } from "./planTurns.ts";
import { TeamPlanPublish } from "./TeamPlanPublish.ts";

/** `.team/plan.json`: the plan and its brief, so a teammate's AI can answer a push-back. */
export const SharedPlanFile = Schema.Struct({ brief: PlanBrief, plan: PlanResult });
export const encodeSharedPlan = Schema.encodeEffect(Schema.fromJsonString(SharedPlanFile));
const decodeSharedPlan = Schema.decodeUnknownEffect(Schema.fromJsonString(SharedPlanFile));

type MemberAct = TeamPlanActInput["act"];

export class TeamPlanShared extends Context.Service<
  TeamPlanShared,
  {
    /** One Note per decision, for everyone's votes; this member decides by default. */
    readonly share: (input: {
      readonly teamId: TeamId;
      readonly member: TeamMember;
      readonly decisions: ReadonlyArray<DecisionRecord>;
      readonly numbers: ReadonlyArray<{ readonly number: string; readonly title: string }>;
    }) => Effect.Effect<void, TeamPlanningError>;
    /** A vote, or the decider's decide, reopen or hand-over. */
    readonly act: (input: {
      readonly teamId: TeamId;
      readonly noteId: string;
      readonly act: MemberAct;
    }) => Effect.Effect<{}, TeamPlanningError>;
    /** A push-back by any member: one writer turn on this member's own AI. */
    readonly pushBack: (input: {
      readonly teamId: TeamId;
      readonly noteId: string;
      readonly message: string;
    }) => Effect.Effect<{}, TeamPlanningError>;
  }
>()("t3/team/planning/TeamPlanShared") {}

const fail = (detail: string) => new TeamPlanningError({ detail });

const cut = (text: string, max = 480) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

/** The reply line every reader sees for an act. */
function actText(act: TeamNoteAct, nameOf: (memberId: string) => string): string {
  switch (act._tag) {
    case "vote":
      return act.choice === "agree"
        ? "Agrees."
        : act.choice === "prefer"
          ? `Prefers ${act.option}.${act.reason ? ` ${act.reason}` : ""}`
          : `Against.${act.reason ? ` ${act.reason}` : ""}`;
    case "decide":
      return `Decided: ${act.pick}.`;
    case "reopen":
      return "Reopened it.";
    case "handover":
      return `Handed the decision to ${nameOf(act.to)}.`;
    case "pushBack":
      return cut(
        `Pushed back: "${act.message}" The plan's writer ${pushBackOutcome(act)}: ${act.answer}`,
      );
  }
}

/**
 * The reasoning for a decided pick that isn't the plan's: the writer's answer to the push-back that
 * proposed it, or a plain line when the decider switched without one. Null keeps the plan's own.
 */
function decidedWhy(
  planPick: string,
  state: NonNullable<ReturnType<typeof teamDecisionState>>,
  nameOf: (memberId: string) => string,
): string | null {
  if (state.pick === planPick) return null;
  const pushBack = state.pushBacks.findLast(
    (entry) =>
      entry.verdict === "change" && entry.pick === state.pick && entry.answer.trim() !== "",
  );
  if (pushBack !== undefined) return pushBack.answer;
  const by = state.decidedBy ?? state.decider;
  return `${nameOf(by)} picked this after the team's votes.`;
}

/** How a member's vote reads in the decision file. */
const voteLine = (
  vote: Extract<TeamNoteAct, { readonly _tag: "vote" }> & { readonly by: string },
  nameOf: (memberId: string) => string,
) => `${nameOf(vote.by)}: ${actText(vote, nameOf).replace(/\.$/u, "").toLowerCase()}`;

const make = Effect.gen(function* () {
  const teams = yield* TeamService;
  const projects = yield* ProjectService.ProjectService;
  const providers = yield* ProviderRegistry.ProviderRegistry;
  const fileContext = yield* Effect.context<FileSystem.FileSystem | Path.Path>();
  const turns = yield* makePlanTurns;
  const publish = yield* TeamPlanPublish;

  const me = Effect.fn("TeamPlanShared.me")(function* (teamId: TeamId) {
    const member = yield* teams.currentMember(teamId);
    if (Option.isNone(member)) return yield* fail("This team is not open here.");
    return member.value;
  });

  const namesOf = Effect.fn("TeamPlanShared.namesOf")(function* (teamId: TeamId) {
    const members = yield* teams.listMembers(teamId).pipe(Effect.orElseSucceed(() => []));
    return (memberId: string) =>
      members.find((member) => member.memberId === memberId)?.displayName ?? memberId;
  });

  const noteOf = Effect.fn("TeamPlanShared.noteOf")(function* (teamId: TeamId, noteId: string) {
    const notes = yield* teams.listNotes(teamId).pipe(Effect.mapError((e) => fail(e.message)));
    const note = notes.find((candidate) => candidate.noteId === noteId);
    if (note?.decision == null) return yield* fail("That decision is gone.");
    return note as TeamNote & { readonly decision: TeamNoteDecision };
  });

  /** This server's checkout of the team: a project whose `.team/team.json` is that team's. */
  const localTeamRoot = Effect.fn("TeamPlanShared.localTeamRoot")(function* (teamId: TeamId) {
    const shells = yield* projects.listShells().pipe(Effect.orElseSucceed(() => []));
    for (const project of shells) {
      const found = yield* findTeamFile(project.workspaceRoot).pipe(
        Effect.provide(fileContext),
        Effect.orElseSucceed(() => Option.none()),
      );
      if (Option.isSome(found) && found.value.teamFile.teamId === teamId) {
        return found.value.teamRoot;
      }
    }
    return yield* fail("This team's project is not open on this computer.");
  });

  const reply = Effect.fn("TeamPlanShared.reply")(function* (
    teamId: TeamId,
    noteId: string,
    act: TeamNoteAct,
    text: string,
  ) {
    const member = yield* me(teamId);
    yield* teams
      .replyToNote({ teamId, memberId: member.memberId, noteId, text, act })
      .pipe(Effect.mapError((e) => fail(e.message)));
  });

  /** The decider's checkout follows the decision: its file, then every active plan rule. */
  const writeDecided = Effect.fn("TeamPlanShared.writeDecided")(
    function* (teamId: TeamId, note: TeamNote & { readonly decision: TeamNoteDecision }) {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const state = teamDecisionState(note)!;
      const nameOf = yield* namesOf(teamId);
      const root = yield* localTeamRoot(teamId);
      const folder = path.join(root, TEAM_DIRECTORY_NAME, TEAM_DECISIONS_DIRECTORY_NAME);
      const names = yield* fs.readDirectory(folder).pipe(Effect.orElseSucceed(() => []));
      const existing = yield* Effect.forEach(
        names.filter((name) => name.endsWith(".md")),
        (name) =>
          fs
            .readFileString(path.join(folder, name))
            .pipe(Effect.map((raw) => ({ fileName: name, raw }))),
      );
      const fileName = findPlanDecisionFile(existing, note.decision);
      if (fileName === undefined) {
        return yield* fail(
          `Decision ${note.decision.number}'s file is not in this folder yet: click Get it on Team home first.`,
        );
      }
      const file = path.join(folder, fileName);
      // Sent to the team as one version, minus any file holding the decider's own unsaved work.
      const shared = [
        `${TEAM_DIRECTORY_NAME}/${TEAM_DECISIONS_DIRECTORY_NAME}/${fileName}`,
        `${TEAM_DIRECTORY_NAME}/${TEAM_RULEBOOK_FILE_NAME}`,
        AGENTS_FILE,
      ];
      const before = yield* publish.check(
        root,
        shared.map((sharedPath) => ({ path: sharedPath, status: "changed" })),
      );
      if (before.blocked.length > 0) {
        return yield* fail(
          `${before.blocked.join(", ")} ${before.blocked.length === 1 ? "has" : "have"} your own unsaved changes. Save or undo them before deciding.`,
        );
      }
      const nextDecisionContent = decidedDecisionFile(yield* fs.readFileString(file), {
        status: state.status,
        pick: state.pick,
        rule: state.rule,
        votes: [
          ...state.votes.map((vote) => voteLine(vote, nameOf)),
          ...state.pushBacks.map(
            (pushBack) => `${nameOf(pushBack.by)}: ${actText(pushBack, nameOf)}`,
          ),
        ],
        decidedBy: state.decidedBy === null ? null : nameOf(state.decidedBy),
        why: decidedWhy(note.decision.picked, state, nameOf),
      });
      yield* writeFileStringAtomically({ filePath: file, contents: nextDecisionContent });
      const files = existing
        .toSorted((a, b) => a.fileName.localeCompare(b.fileName))
        .map((entry) =>
          entry.fileName === fileName
            ? { fileName: entry.fileName, raw: nextDecisionContent }
            : entry,
        );
      const rulebookFile = path.join(root, TEAM_DIRECTORY_NAME, TEAM_RULEBOOK_FILE_NAME);
      const agentsFile = path.join(root, AGENTS_FILE);
      const existingAgents = yield* fs
        .readFileString(agentsFile)
        .pipe(Effect.orElseSucceed(() => null));
      const next = withPlanRules(
        {
          rulebook: yield* fs
            .readFileString(rulebookFile)
            .pipe(Effect.orElseSucceed(() => TEAM_RULEBOOK_TEMPLATE)),
          agents: existingAgents,
        },
        rulesFromDecisionFiles(files),
      );
      yield* writeFileStringAtomically({ filePath: rulebookFile, contents: next.rulebook });
      // Only touch AGENTS.md when it already exists so opting out of "Tell AI tools" is respected.
      if (existingAgents !== null) {
        yield* writeFileStringAtomically({ filePath: agentsFile, contents: next.agents });
      }
      const writable = existingAgents !== null ? shared : shared.filter((p) => p !== AGENTS_FILE);
      const changed = yield* publish.check(
        root,
        writable.map((sharedPath) => ({ path: sharedPath, status: "changed" })),
      );
      // `check` after writing lists what changed; files with nothing new are left out.
      yield* publish.publish(
        root,
        changed.blocked,
        `${state.status === "active" ? "Decided" : "Reopened"} ${note.decision.number} ${note.decision.title}: ${state.pick}`,
      );
    },
    Effect.provide(fileContext),
    Effect.mapError((error) =>
      error._tag === "TeamPlanningError"
        ? error
        : fail(`Could not write the decision: ${error.message}`),
    ),
  );

  const share = Effect.fn("TeamPlanShared.share")(function* (input: {
    readonly teamId: TeamId;
    readonly member: TeamMember;
    readonly decisions: ReadonlyArray<DecisionRecord>;
    readonly numbers: ReadonlyArray<{ readonly number: string; readonly title: string }>;
  }) {
    for (const record of input.decisions) {
      const { decision } = record;
      // The number the save gave its file, which can differ from the plan's own numbering.
      const number =
        input.numbers.find((entry) => sameText(entry.title, decision.title))?.number ??
        record.number;
      yield* teams
        .writeNote({
          teamId: input.teamId,
          memberId: input.member.memberId,
          to: null,
          text: cut(`Plan decision ${number}, ${decision.title}: ${decision.picked}. Vote on it.`),
          forAgents: false,
          decision: {
            number,
            title: decision.title,
            picked: decision.picked,
            options: decision.options,
            why: decision.why,
            rule: decision.rule,
            decider: input.member.memberId,
          },
        })
        .pipe(Effect.mapError((e) => fail(e.message)));
    }
  });

  const act = Effect.fn("TeamPlanShared.act")(function* (input: {
    readonly teamId: TeamId;
    readonly noteId: string;
    readonly act: MemberAct;
  }) {
    if (input.act._tag === "pushBack") return yield* fail("Push back with the Push back button.");
    const member = yield* me(input.teamId);
    const note = yield* noteOf(input.teamId, input.noteId);
    const problem = teamDecisionActProblem(note, member.memberId, input.act);
    if (problem !== null) return yield* fail(problem);
    const text = actText(input.act, yield* namesOf(input.teamId));
    if (input.act._tag === "decide" || input.act._tag === "reopen") {
      // Write and push the updated decision/rulebook files before marking the note decided,
      // so a missing file or failed push never leaves the team note ahead of the repo.
      const createdAt = DateTime.formatIso(yield* DateTime.now);
      const projectedNote: TeamNote & { readonly decision: TeamNoteDecision } = {
        ...note,
        acts: [
          ...note.acts,
          {
            replyId: "pending",
            by: member.memberId,
            act: input.act,
            createdAt,
          },
        ],
      };
      yield* writeDecided(input.teamId, projectedNote);
    }
    yield* reply(input.teamId, input.noteId, input.act, text);
    return {};
  });

  const pushBack = Effect.fn("TeamPlanShared.pushBack")(function* (input: {
    readonly teamId: TeamId;
    readonly noteId: string;
    readonly message: string;
  }) {
    const member = yield* me(input.teamId);
    const note = yield* noteOf(input.teamId, input.noteId);
    const draft: TeamNoteAct = {
      _tag: "pushBack",
      message: input.message,
      verdict: "defend",
      answer: "",
      pick: "",
      rule: "",
    };
    const problem = teamDecisionActProblem(note, member.memberId, draft);
    if (problem !== null) return yield* fail(problem);
    const seats = pickPlanSeats(yield* providers.getProviders);
    if (seats === null) return yield* fail("Connect Codex or Claude first, in Setup.");
    const root = yield* localTeamRoot(input.teamId);
    const shared = yield* Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      return yield* decodeSharedPlan(yield* fs.readFileString(path.join(root, PLAN_DATA_FILE)));
    }).pipe(
      Effect.provide(fileContext),
      Effect.mapError(() =>
        fail(
          `Get the plan first: click Get it on Team home (${PLAN_DATA_FILE} is not in this folder yet).`,
        ),
      ),
    );
    const record = shared.plan.decisions.find((item) =>
      sameText(item.decision.title, note.decision.title),
    );
    if (record === undefined) return yield* fail("This decision is not in the shared plan.");
    const answered = yield* turns
      .answer({
        brief: shared.brief,
        result: shared.plan,
        record,
        ask: { kind: "push-back", message: input.message },
        by: member.displayName,
        writer: seats.writer,
      })
      .pipe(
        Effect.mapError((error) => fail(String((error as { message?: unknown }).message ?? error))),
      );
    const changed = answered.record.decision.picked !== record.decision.picked;
    const act: TeamNoteAct = {
      _tag: "pushBack",
      message: cut(input.message, 200),
      verdict: changed ? "change" : "defend",
      answer: cut(answered.record.history.at(-1)?.text ?? "", 300),
      pick: answered.record.decision.picked,
      rule: answered.record.decision.rule,
    };
    yield* reply(input.teamId, input.noteId, act, actText(act, yield* namesOf(input.teamId)));
    return {};
  });

  return TeamPlanShared.of({ share, act, pushBack });
});

export const layer = Layer.effect(TeamPlanShared, make);
