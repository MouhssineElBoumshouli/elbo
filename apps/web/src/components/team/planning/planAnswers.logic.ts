// team-layer: the planning questions as data (team/PLANNING_FEATURE_PLAN.md section 4): the answers,
// the brief they become, the size sentence, and the words on the progress line and error card.
import type { ServerProvider } from "@t3tools/contracts/server";
import {
  suggestTeamPlanSize,
  type TeamPlanBrief,
  teamPlanHours,
  type TeamPlanRunState,
  type TeamPlanSize,
} from "@t3tools/contracts/teamPlanning";
import { classifyTurnFailure } from "@t3tools/shared/limitFailure";

import { aiName, limitCardWords, resetPhrase } from "../limits/limitCard.logic";
import { isSetupProblem, setupProblemWords } from "../limits/setupProblem.logic";

export type DeadlineUnit = "days" | "weeks" | "months";

export interface PlanPersonAnswer {
  readonly name: string;
  /** The Elbo team member this row is, or null for someone not in Elbo yet. */
  readonly memberId: string | null;
  readonly skills: string;
  /** Hours a week, or hours in total when the deadline is under a week. */
  readonly hours: string;
}

/** One of the AI's questions, with what the person answered. */
export interface PlanAnswered {
  readonly question: string;
  readonly answer: string;
}

/** What "I don't know" sends: the AI then goes with its own suggestion. */
export const YOU_CHOOSE = "I don't know, you choose";

export interface PlanAnswers {
  readonly what: string;
  readonly deadlineAmount: string;
  readonly deadlineUnit: DeadlineUnit;
  readonly people: ReadonlyArray<PlanPersonAnswer>;
  readonly answered: ReadonlyArray<PlanAnswered>;
}

/** When no deadline is given, plans assume this. */
const DEFAULT_DEADLINE_DAYS = 42;
const UNIT_DAYS: Record<DeadlineUnit, number> = { days: 1, weeks: 7, months: 30 };

export const emptyAnswers = (people: ReadonlyArray<PlanPersonAnswer>): PlanAnswers => ({
  what: "",
  deadlineAmount: "",
  deadlineUnit: "weeks",
  people,
  answered: [],
});

function deadlineDays(answers: PlanAnswers): number | null {
  const amount = Number(answers.deadlineAmount);
  return Number.isFinite(amount) && amount > 0
    ? Math.round(amount * UNIT_DAYS[answers.deadlineUnit])
    : null;
}

/** Hours are per week, unless the whole project is under a week. */
export const hoursPerWeek = (answers: PlanAnswers) =>
  (deadlineDays(answers) ?? DEFAULT_DEADLINE_DAYS) >= 7;

/** The brief every planning turn reads. An empty field means "not sure, suggest something". */
export function briefFromAnswers(answers: PlanAnswers, lead: string | null): TeamPlanBrief {
  const given = deadlineDays(answers);
  const days = given ?? DEFAULT_DEADLINE_DAYS;
  return {
    what: answers.what.trim(),
    users: "",
    mustHaves: [],
    niceToHaves: [],
    deadline: given === null ? "" : `${answers.deadlineAmount.trim()} ${answers.deadlineUnit}`,
    deadlineDays: days,
    people: answers.people
      .filter((person) => person.name.trim().length > 0)
      .map((person) => {
        const hours = Math.max(0, Number(person.hours) || 0);
        return {
          name: person.name.trim(),
          skills: person.skills
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
          hours: Math.round(hoursPerWeek(answers) ? hours * (days / 7) : hours),
        };
      }),
    budget: "",
    outsideRules: [],
    ai: "",
    feel: "",
    notes: "",
    ...(lead === null ? {} : { lead }),
    answered: answers.answered,
  };
}

export const suggestedSize = (brief: TeamPlanBrief): TeamPlanSize =>
  suggestTeamPlanSize(brief.people.length, teamPlanHours(brief), brief.deadlineDays);

function deadlineWords(days: number): string {
  if (days % 7 === 0 && days >= 14) return `${days / 7} weeks`;
  if (days === 7) return "1 week";
  return days === 1 ? "1 day" : `${days} days`;
}

/** "This looks like a medium project: 3 people, 6 weeks." Never names a deadline nobody gave. */
export function sizeSentence(brief: TeamPlanBrief, size: TeamPlanSize): string {
  const people = brief.people.length === 1 ? "1 person" : `${brief.people.length} people`;
  const time = brief.deadline === "" ? "" : `, ${deadlineWords(brief.deadlineDays)}`;
  return `This looks like a ${size} project: ${people}${time}.`;
}

export const SIZE_HINTS: Record<TeamPlanSize, string> = {
  small: "One page and a to-do list.",
  medium: "All the parts, kept short.",
  large: "The full plan, with a schedule by week.",
};

/** The progress line while the plan is being written and reviewed. */
export function progressText(state: TeamPlanRunState): string {
  const writer = state.writer.name;
  const reviewer = state.reviewer.name;
  if (state.status === "done") return "The plan is ready.";
  if (state.status === "stopped") return "Stopped. Nothing was saved.";
  if (state.status === "failed") return "The plan could not be finished.";
  switch (state.step) {
    case "designing":
      return `${reviewer} is sketching another way to build it, to compare`;
    case "reviewing":
      return state.round > 1 ? `${reviewer} is checking the fixes` : `${reviewer} is reviewing it`;
    case "fixing":
      return `${writer} is fixing ${state.points === 1 ? "1 point" : `${state.points} points`}`;
    case "shortening":
      return `${writer} is making it shorter`;
    default:
      return `${writer} is working out the plan`;
  }
}

/** Said under the progress line. One AI doing both jobs reads as one sentence, not its name twice. */
export function planWorkNote(state: TeamPlanRunState): string {
  const writer = state.writer.name;
  return state.sameProvider
    ? `${writer} writes the plan, then checks it again from scratch. This takes a few minutes.`
    : `${writer} writes the plan and ${state.reviewer.name} looks for mistakes. This takes a few minutes.`;
}

/** An error in the limit card's words when an account ran out; else the raw message is only a detail. */
export function planErrorWords(
  state: TeamPlanRunState,
  provider: ServerProvider | undefined,
): { readonly title: string; readonly description: string; readonly details?: string } {
  const message = state.error?.message ?? "";
  const kind = classifyTurnFailure({
    class: state.error?.failureClass ?? null,
    code: state.error?.code ?? null,
    message,
    resetAt: null,
  });
  if (isSetupProblem(kind.kind)) {
    return setupProblemWords(kind.kind, state.error?.driver ?? provider?.driver ?? "");
  }
  if (kind.kind === "limit" || kind.kind === "subscription") {
    return limitCardWords(
      kind.kind,
      provider,
      kind.kind === "limit" ? resetPhrase(null, kind.resetText) : null,
      state.error?.driver ?? provider?.driver ?? "",
    );
  }
  const name = aiName(state.error?.driver ?? "");
  return {
    title: `${name.length > 0 ? name : "The AI"} could not finish the plan`,
    description: "Your answers are kept. A second try usually works.",
    ...(message.length > 0 ? { details: message } : {}),
  };
}

const VALID_UNITS = new Set<DeadlineUnit>(["days", "weeks", "months"]);
const isAnswered = (value: unknown): value is PlanAnswered => {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.question === "string" && typeof candidate.answer === "string";
};

const isPersonAnswer = (value: unknown): value is PlanPersonAnswer => {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.name === "string" &&
    (candidate.memberId === null || typeof candidate.memberId === "string") &&
    typeof candidate.skills === "string" &&
    typeof candidate.hours === "string"
  );
};

/**
 * Answers kept as JSON (with a run, or as a draft) read back over `fallback`: a field that is
 * missing or the wrong shape, say from an older version, keeps the fallback's value.
 */
export function answersFromJson(text: string | null, fallback: PlanAnswers): PlanAnswers {
  let parsed: unknown;
  try {
    parsed = text === null ? null : JSON.parse(text);
  } catch {
    return fallback;
  }
  if (typeof parsed !== "object" || parsed === null) return fallback;
  const saved = parsed as Record<string, unknown>;
  const str = (key: "what" | "deadlineAmount") =>
    typeof saved[key] === "string" ? saved[key] : fallback[key];
  return {
    what: str("what"),
    deadlineAmount: str("deadlineAmount"),
    deadlineUnit:
      typeof saved.deadlineUnit === "string" && VALID_UNITS.has(saved.deadlineUnit as DeadlineUnit)
        ? (saved.deadlineUnit as DeadlineUnit)
        : fallback.deadlineUnit,
    people:
      Array.isArray(saved.people) && saved.people.every(isPersonAnswer)
        ? saved.people
        : fallback.people,
    answered:
      Array.isArray(saved.answered) && saved.answered.every(isAnswered)
        ? saved.answered
        : fallback.answered,
  };
}
