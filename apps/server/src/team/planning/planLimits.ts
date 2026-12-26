import { suggestTeamPlanSize, TeamPlanSize } from "@t3tools/contracts/teamPlanning";

export const PlanSize = TeamPlanSize;
export type PlanSize = TeamPlanSize;

/** Hard limits per plan size, counted on the plan the team reads. */
export const PLAN_LIMITS: Record<
  PlanSize,
  { readonly decisions: number; readonly words: number; readonly rules: number }
> = {
  small: { decisions: 2, words: 500, rules: 2 },
  medium: { decisions: 6, words: 1_500, rules: 4 },
  large: { decisions: 10, words: 3_000, rules: 6 },
};

/** One requirement in a short line; longer ones are feature details that belong in tasks. */
export const RULE_MAX_WORDS = 20;

/** Decisions the lead is asked about; the rest are the AI's, checked by the reviewer. */
export const MAX_LEAD_QUESTIONS = 3;

/** At or under this many days, the schedule goes in time blocks and storage stays simple. */
export const SHORT_DEADLINE_DAYS = 7;

export const suggestSize = suggestTeamPlanSize;

export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Up to 10% over the limit is not worth a turn: a plan only counts as too long past this. */
const wordCeiling = (size: PlanSize) => Math.floor(PLAN_LIMITS[size].words * 1.1);

export const overWordLimit = (markdown: string, size: PlanSize) =>
  wordCount(markdown) > wordCeiling(size);
