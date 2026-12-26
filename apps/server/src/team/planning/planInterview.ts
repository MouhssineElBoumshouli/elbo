// team-layer: the questions before a plan, one at a time (team/PLANNING_FEATURE_PLAN.md): the person
// leading the project is rarely an engineer, so each question is one they can answer, comes with a
// suggestion, and follows from the last answer. Technical choices are never asked here.
import type { TeamPlanAskResult, TeamPlanQuestion } from "@t3tools/contracts/teamPlanning";
import * as Schema from "effect/Schema";

import { briefText, type PlanBrief, totalHours } from "./planBrief.ts";
import { optionsAround } from "./planChallenge.ts";
import { type PlanSize, suggestSize } from "./planLimits.ts";

/** Questions at most; the AI stops earlier when an answer would no longer change the plan. */
const MAX_QUESTIONS: Record<PlanSize, number> = { small: 3, medium: 5, large: 7 };

export const questionsLeft = (brief: PlanBrief) =>
  Math.max(
    0,
    MAX_QUESTIONS[suggestSize(brief.people.length, totalHours(brief), brief.deadlineDays)] -
      (brief.answered?.length ?? 0),
  );

// Every field is required: Codex's structured output rejects optional ones.
export const QuestionReply = Schema.Struct({
  enough: Schema.Boolean,
  question: Schema.String,
  why: Schema.String,
  suggestion: Schema.String,
  options: Schema.Array(Schema.String),
});
export type QuestionReply = typeof QuestionReply.Type;

export function questionPrompt(brief: PlanBrief): string {
  return `You lead projects for a living. You are helping the person who starts and leads this one. They are usually not an engineer, and may never have worked in a team. Before anyone plans, find the one thing you most need to know from them.

- Ask the one question whose answer would change the plan most. Build on their last answer; when it was vague, ask what they meant. Never ask what they already told you. For a class project, what the teacher requires and grades usually comes first.
- Ask only what they can know: who uses it and when, what must work first, what it should look like when it is finished, who judges it and what they require, what already exists, money, whose data it holds.
- Never ask about technology: no languages, frameworks, databases, hosting, or how parts connect. You decide those yourself later. If the answer matters to a technical choice, ask about the situation behind it ("Will people use it without internet?").
- question: one question, under 25 words, everyday words.
- why: one short sentence on what the answer changes, with the time or money when it does ("Accounts add about two days.").
- options: 2 to 4 answers of a few words each that really lead to different plans. suggestion: the one you would choose for them, copied word for word from options. When only they can know the answer, options are the likely ones. Never offer "not sure": the app has a button for that.
- enough: true when nothing they could answer would still change the plan much; then leave the other fields "" and options []. A small project needs very few questions. You can ask ${questionsLeft(brief)} more at most.

## What they told you so far
${briefText(brief)}`;
}

/** The reply as the page shows it: null when there is nothing left worth asking. */
export function nextQuestion(reply: QuestionReply): TeamPlanQuestion | null {
  const question = reply.question.trim();
  if (reply.enough || question === "") return null;
  const suggestion = reply.suggestion.trim();
  const options = optionsAround(
    suggestion,
    reply.options.map((option) => option.trim()),
  ).filter(Boolean);
  return {
    question,
    why: reply.why.trim(),
    suggestion,
    options: options.slice(0, 5),
  };
}

export const NO_MORE_QUESTIONS: TeamPlanAskResult = { next: null, left: 0 };
