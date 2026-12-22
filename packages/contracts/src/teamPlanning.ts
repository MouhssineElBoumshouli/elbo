/**
 * Planning a project before building it (fork-only, team/PLANNING_FEATURE_PLAN.md): the brief the
 * questions become, a planning run's progress and result, and the save preview. The server runs
 * one AI writing and the other reviewing; clients only show these shapes.
 */
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ProjectId } from "./baseSchemas.ts";
import { TeamId } from "./team.ts";
import { TeamNoteAct } from "./teamNotes.ts";

/** One person on the project. An empty answer anywhere means "not sure, suggest something". */
export const TeamPlanPerson = Schema.Struct({
  /** For a team member, their Elbo name, so plan tasks match their login. */
  name: Schema.String,
  skills: Schema.Array(Schema.String),
  /** Hours this person can give before the deadline, in total. */
  hours: Schema.Number,
});
export type TeamPlanPerson = typeof TeamPlanPerson.Type;

/** The answers to the planning questions, as every planning turn reads them. */
export const TeamPlanBrief = Schema.Struct({
  what: Schema.String,
  users: Schema.String,
  mustHaves: Schema.Array(Schema.String),
  niceToHaves: Schema.Array(Schema.String),
  deadline: Schema.String,
  deadlineDays: Schema.Number,
  people: Schema.Array(TeamPlanPerson),
  budget: Schema.String,
  outsideRules: Schema.Array(Schema.String),
  ai: Schema.String,
  feel: Schema.String,
  notes: Schema.String,
  /** The project's own AGENTS.md / CLAUDE.md lines; the server adds them, and the plan follows them. */
  projectRules: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Who starts and decides the project, by the name used in `people`. */
  lead: Schema.optionalKey(Schema.String),
  /** The questions the AI asked before planning, oldest first, with the lead's answers. */
  answered: Schema.optionalKey(
    Schema.Array(Schema.Struct({ question: Schema.String, answer: Schema.String })),
  ),
});
export type TeamPlanBrief = typeof TeamPlanBrief.Type;

export const TeamPlanSize = Schema.Literals(["small", "medium", "large"]);
export type TeamPlanSize = typeof TeamPlanSize.Type;

export const teamPlanHours = (brief: Pick<TeamPlanBrief, "people">) =>
  brief.people.reduce((sum, person) => sum + person.hours, 0);

/** The size the questions suggest; the person can change it. */
export function suggestTeamPlanSize(people: number, hours: number, days: number): TeamPlanSize {
  if (people <= 1 && hours <= 20) return "small";
  if (people >= 3 && days >= 70) return "large";
  return "medium";
}

/** Asks the AI for the next question before a plan is written. */
export const TeamPlanAskInput = Schema.Struct({ projectId: ProjectId, brief: TeamPlanBrief });
export type TeamPlanAskInput = typeof TeamPlanAskInput.Type;

export const TeamPlanQuestion = Schema.Struct({
  question: Schema.String,
  /** What the answer changes, in one sentence. */
  why: Schema.String,
  suggestion: Schema.String,
  /** The suggestion first. */
  options: Schema.Array(Schema.String),
});
export type TeamPlanQuestion = typeof TeamPlanQuestion.Type;

/** `next` is null when the AI knows enough to write the plan. */
export const TeamPlanAskResult = Schema.Struct({
  next: Schema.NullOr(TeamPlanQuestion),
  /** How many questions there can still be, this one included. */
  left: Schema.Number,
});
export type TeamPlanAskResult = typeof TeamPlanAskResult.Type;

export const TeamPlanStartInput = Schema.Struct({
  projectId: ProjectId,
  brief: TeamPlanBrief,
  size: TeamPlanSize,
  /** The plan page's answers as JSON, kept with the run so "Change the answers" brings them back. */
  answers: Schema.String.check(Schema.isMaxLength(50_000)),
});
export type TeamPlanStartInput = typeof TeamPlanStartInput.Type;

export const TeamPlanRunInput = Schema.Struct({ runId: Schema.String });
export type TeamPlanRunInput = typeof TeamPlanRunInput.Type;

export const TeamPlanStartResult = TeamPlanRunInput;

/** Save options: Elbo's section in AGENTS.md and the import in CLAUDE.md are on by default. */
export const TeamPlanSaveInput = Schema.Struct({
  runId: Schema.String,
  tellAgents: Schema.Boolean,
  /** A team project: share for votes (decisions "proposed", rules after the decider decides). */
  share: Schema.Boolean,
});
export type TeamPlanSaveInput = typeof TeamPlanSaveInput.Type;

export const TeamPlanLatestInput = Schema.Struct({ projectId: ProjectId });
export type TeamPlanLatestInput = typeof TeamPlanLatestInput.Type;
/** The project's newest plan that isn't saved yet, so the plan page opens where it was. */
export const TeamPlanLatestResult = Schema.Struct({ runId: Schema.NullOr(Schema.String) });

/** One of the person's connected AIs, as it takes part in a run. */
export const TeamPlanAgent = Schema.Struct({
  /** "codex" or "claudeAgent". */
  driver: Schema.String,
  /** "Codex" or "Claude". */
  name: Schema.String,
  model: Schema.String,
});
export type TeamPlanAgent = typeof TeamPlanAgent.Type;

export const TeamPlanStep = Schema.Literals([
  "designing",
  "writing",
  "reviewing",
  "fixing",
  "shortening",
]);
export type TeamPlanStep = typeof TeamPlanStep.Type;

/** A blocker or should the review raised, and what the writer did with it. */
export const TeamPlanChange = Schema.Struct({
  round: Schema.Number,
  severity: Schema.Literals(["blocker", "should", "nit"]),
  /** "reviewer", or "check" for the app's own checks (word limit). */
  from: Schema.String,
  point: Schema.String,
  outcome: Schema.String,
  reason: Schema.String,
});
export type TeamPlanChange = typeof TeamPlanChange.Type;

/** "open" until the person agrees, gets an answer to a push-back, or picks against the advice. */
export const TeamPlanDecisionStatus = Schema.Literals([
  "open",
  "agreed",
  "answered",
  "against-advice",
]);
export type TeamPlanDecisionStatus = typeof TeamPlanDecisionStatus.Type;

/** One line of "How we got here". */
export const TeamPlanDecisionStep = Schema.Struct({
  kind: Schema.Literals(["pushed-back", "defended", "changed", "picked"]),
  by: Schema.String,
  text: Schema.String,
  /** The plan parts and tasks the answer rewrote, by name. */
  updated: Schema.Array(Schema.String),
});
export type TeamPlanDecisionStep = typeof TeamPlanDecisionStep.Type;

/** Plans written before the AI settled technical choices itself asked about every decision. */
export const TEAM_PLAN_OLD_QUESTION = "Do you agree with this choice?";

export const TeamPlanDecision = Schema.Struct({
  number: Schema.String,
  title: Schema.String,
  /** What the lead is asked, in everyday words; "" for a technical choice the AI made itself. */
  question: Schema.String.pipe(Schema.withDecodingDefault(Effect.succeed(TEAM_PLAN_OLD_QUESTION))),
  /** The choice explained to someone who has never written code. */
  explain: Schema.String.pipe(Schema.withDecodingDefault(Effect.succeed(""))),
  picked: Schema.String,
  options: Schema.Array(Schema.String),
  why: Schema.String,
  rule: Schema.String,
  /** False for a "smaller choice" past the size's decision limit. */
  main: Schema.Boolean,
  status: TeamPlanDecisionStatus,
  /** The writer's pick when the person chose against it; "" otherwise. */
  advice: Schema.String,
  risk: Schema.String,
  history: Schema.Array(TeamPlanDecisionStep),
});
export type TeamPlanDecision = typeof TeamPlanDecision.Type;

/** Only a question for the lead waits for an answer; the AI's own technical choices never do. */
export const teamPlanNeedsAnswer = (decision: Pick<TeamPlanDecision, "question" | "status">) =>
  decision.question.trim() !== "" && decision.status === "open";

/** A finished plan as the plan page shows it. */
export const TeamPlanView = Schema.Struct({
  title: Schema.String,
  size: TeamPlanSize,
  /** The writer's plan text; the page shows the decisions after it. */
  body: Schema.String,
  /** 3 to 6 checks: the version is done when each one passes, and nothing else is needed. */
  // Plans saved before "Done when" existed have none; without the default they could not be read.
  doneWhen: Schema.Array(Schema.Struct({ mustHave: Schema.String, done: Schema.String })).pipe(
    Schema.withDecodingDefault(Effect.succeed([])),
  ),
  decisions: Schema.Array(TeamPlanDecision),
  words: Schema.Number,
  scores: Schema.Array(Schema.Number),
  changes: Schema.Array(TeamPlanChange),
  nits: Schema.Number,
});
export type TeamPlanView = typeof TeamPlanView.Type;

export const TeamPlanRunError = Schema.Struct({
  message: Schema.String,
  /** The adapter's failure class and code, for the limit card's words. */
  failureClass: Schema.NullOr(Schema.String),
  code: Schema.NullOr(Schema.String),
  /** Which AI failed. */
  driver: Schema.NullOr(Schema.String),
});
export type TeamPlanRunError = typeof TeamPlanRunError.Type;

export const TeamPlanRunState = Schema.Struct({
  runId: Schema.String,
  projectId: ProjectId,
  status: Schema.Literals(["running", "done", "failed", "stopped", "interrupted"]),
  step: Schema.NullOr(TeamPlanStep),
  round: Schema.Number,
  /** How many points the writer is fixing, during "fixing". */
  points: Schema.Number,
  writer: TeamPlanAgent,
  reviewer: TeamPlanAgent,
  /** Only one AI is connected, so it reviews its own plan in a fresh session. */
  sameProvider: Schema.Boolean,
  view: Schema.NullOr(TeamPlanView),
  error: Schema.NullOr(TeamPlanRunError),
  /** The decision the writer is answering now, after a push-back or a pick. */
  answering: Schema.NullOr(
    Schema.Struct({ number: Schema.String, kind: Schema.Literals(["push-back", "pick"]) }),
  ),
  /** Goes up on every change, so a client keeps the newest of two copies. */
  version: Schema.Number,
  /** A restart cut off the writing ("run") or the writer's answer on one decision. */
  interrupted: Schema.NullOr(
    Schema.Struct({ kind: Schema.Literals(["run", "decision"]), number: Schema.String }),
  ),
  /** The answers the run started from (TeamPlanStartInput.answers). */
  answers: Schema.String,
});
export type TeamPlanRunState = typeof TeamPlanRunState.Type;

export const TeamPlanSaveFile = Schema.Struct({
  path: Schema.String,
  status: Schema.Literals(["new", "changed", "unchanged"]),
  detail: Schema.String,
});

export const TeamPlanSaveTask = Schema.Struct({
  action: Schema.Literals(["create", "update", "keep", "remove"]),
  title: Schema.String,
  owner: Schema.String,
  paths: Schema.Array(Schema.String),
  note: Schema.String,
});

/** What "Save the plan" writes: shown first, written only after the person confirms. */
export const TeamPlanSavePreview = Schema.Struct({
  /** The folder that holds `.team/`. */
  folder: Schema.String,
  files: Schema.Array(TeamPlanSaveFile),
  rules: Schema.Struct({
    added: Schema.Array(Schema.String),
    removed: Schema.Array(Schema.String),
  }),
  tasks: Schema.Array(TeamPlanSaveTask),
  /** Plan rules not written: each says the opposite of a line the person wrote. */
  held: Schema.Array(
    Schema.Struct({ number: Schema.String, rule: Schema.String, line: Schema.String }),
  ),
  /** Decisions from an earlier plan that this one doesn't have; they stay active. */
  kept: Schema.Array(Schema.Struct({ number: Schema.String, title: Schema.String })),
  saved: Schema.Boolean,
  /** Shared with the team: the files committed and pushed, and why it can't when blocked. */
  share: Schema.NullOr(
    Schema.Struct({ paths: Schema.Array(Schema.String), blocked: Schema.NullOr(Schema.String) }),
  ),
});
export type TeamPlanSavePreview = typeof TeamPlanSavePreview.Type;

export const TeamPlanDecideInput = Schema.Struct({
  runId: Schema.String,
  number: Schema.String,
  ask: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("agree") }),
    Schema.Struct({ kind: Schema.Literal("pick"), option: Schema.String }),
    Schema.Struct({
      kind: Schema.Literal("push-back"),
      message: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(2000)),
    }),
  ]),
});
export type TeamPlanDecideInput = typeof TeamPlanDecideInput.Type;

/** A vote, or the decider's decide, reopen or hand-over, on a shared decision's Note. */
export const TeamPlanActInput = Schema.Struct({
  teamId: TeamId,
  noteId: Schema.String,
  act: Schema.Union(
    TeamNoteAct.members.filter((member) => member.fields._tag.schema.literal !== "pushBack"),
  ),
});
export type TeamPlanActInput = typeof TeamPlanActInput.Type;

/** A push-back on a shared decision, answered on the clicking member's own AI. */
export const TeamPlanPushBackInput = Schema.Struct({
  teamId: TeamId,
  noteId: Schema.String,
  message: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(2000)),
});
export type TeamPlanPushBackInput = typeof TeamPlanPushBackInput.Type;

export class TeamPlanningError extends Schema.TaggedError<TeamPlanningError>()(
  "TeamPlanningError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}

/** The finish line of a project (Part D): ideas saved for later, and whether the version shipped. */
export const TeamFinishLineInput = Schema.Struct({ projectId: ProjectId });
export type TeamFinishLineInput = typeof TeamFinishLineInput.Type;
export const TeamFinishLineState = Schema.Struct({
  /** `.team/later.md`, oldest first. */
  ideas: Schema.Array(Schema.String),
  /** The "Shipped" date in `.team/plan.md`, or null. */
  shippedOn: Schema.NullOr(Schema.String),
  /** The saved plan's tasks: the version is done when every one of them is. */
  planTasks: Schema.Struct({ total: Schema.Number, done: Schema.Number }),
});
export type TeamFinishLineState = typeof TeamFinishLineState.Type;
export const TeamSaveForLaterInput = Schema.Struct({
  projectId: ProjectId,
  idea: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(500)),
});
export type TeamSaveForLaterInput = typeof TeamSaveForLaterInput.Type;
export const TeamSetShippedInput = Schema.Struct({ projectId: ProjectId, shipped: Schema.Boolean });
export type TeamSetShippedInput = typeof TeamSetShippedInput.Type;
