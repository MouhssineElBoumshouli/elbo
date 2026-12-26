import { TeamPlanBrief, type TeamPlanPerson, teamPlanHours } from "@t3tools/contracts/teamPlanning";
import * as Schema from "effect/Schema";

/** The answers to the planning questions; defined in contracts so clients build it too. */
export const PlanBrief = TeamPlanBrief;
export type PlanBrief = TeamPlanBrief;
export type PlanPerson = TeamPlanPerson;

export const decodeBrief = Schema.decodeUnknownEffect(Schema.fromJsonString(PlanBrief));

export const totalHours = teamPlanHours;

/** People often leave their hours empty; a plan for 0 hours would be nonsense. */
const hoursText = (hours: number) =>
  hours > 0 ? `${hours} hours in total` : "hours not said, assume about 5 a week";

const NOT_SURE = "not sure, suggest something";
const answer = (text: string) => (text.trim().length === 0 ? NOT_SURE : text.trim());
const list = (items: ReadonlyArray<string>) =>
  items.length === 0 ? NOT_SURE : items.map((item) => `- ${item}`).join("\n");

/** The brief every step reads, instead of the question chat. Plain lines keep it short (section 5: under ~600 tokens). */
export function briefText(brief: PlanBrief): string {
  const people = brief.people
    .map(
      (person) =>
        `- ${person.name}: ${person.skills.length > 0 ? person.skills.join(", ") : "no listed skills"}; ${hoursText(person.hours)}`,
    )
    .join("\n");
  return [
    `What: ${answer(brief.what)}`,
    `For whom: ${answer(brief.users)}`,
    `Must do on day one:\n${list(brief.mustHaves)}`,
    `Nice to have, can wait:\n${list(brief.niceToHaves)}`,
    `Deadline: ${answer(brief.deadline)} (${brief.deadlineDays} days)`,
    `Team${totalHours(brief) > 0 ? ` (${totalHours(brief)} hours in total)` : ""}:\n${people}`,
    ...(brief.lead ? [`Project lead: ${brief.lead}, who starts the project and decides`] : []),
    `Budget: ${answer(brief.budget)}`,
    `Outside rules:\n${brief.outsideRules.length === 0 ? "none" : list(brief.outsideRules)}`,
    `AI in it: ${answer(brief.ai)}`,
    `Feel: ${answer(brief.feel)}`,
    ...((brief.answered?.length ?? 0) > 0
      ? [
          `What the lead answered when asked:\n${list(brief.answered!.map((entry) => `${entry.question} → ${entry.answer}`))}`,
        ]
      : []),
    ...(brief.notes.trim().length > 0 ? [`Anything else: ${brief.notes.trim()}`] : []),
    ...((brief.projectRules?.length ?? 0) > 0
      ? [
          `This project's own rules (from its AGENTS.md / CLAUDE.md); the plan must follow them:\n${list(brief.projectRules ?? [])}`,
        ]
      : []),
  ].join("\n");
}

/** Characters / 4, the same estimate section 5 uses. @public, for the eval. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);
