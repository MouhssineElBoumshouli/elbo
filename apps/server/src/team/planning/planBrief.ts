import { TeamPlanBrief, type TeamPlanPerson, teamPlanHours } from "@t3tools/contracts/teamPlanning";
import * as Schema from "effect/Schema";

/** The answers to the planning questions; defined in contracts so clients build it too. */
export const PlanBrief = TeamPlanBrief;
export type PlanBrief = TeamPlanBrief;
export type PlanPerson = TeamPlanPerson;

export const decodeBrief = Schema.decodeUnknownEffect(Schema.fromJsonString(PlanBrief));

export const totalHours = teamPlanHours;

/** The questions keep a stand-in length when no date is given; the plan must not read it as one. */
export const hasDeadline = (brief: Pick<PlanBrief, "deadline">) => brief.deadline.trim().length > 0;

/** People often leave their hours empty; a plan for 0 hours would be nonsense. */
function hoursText(hours: number, brief: PlanBrief): string {
  if (hasDeadline(brief)) {
    return hours > 0 ? `${hours} hours in total` : "hours not said, assume about 5 a week";
  }
  return hours > 0
    ? `about ${Math.max(1, Math.round((hours * 7) / brief.deadlineDays))} hours a week`
    : "hours not said";
}

const NOT_SURE = "not sure, suggest something";
const answer = (text: string) => (text.trim().length === 0 ? NOT_SURE : text.trim());
const list = (items: ReadonlyArray<string>) =>
  items.length === 0 ? NOT_SURE : items.map((item) => `- ${item}`).join("\n");

/** The brief every step reads, instead of the question chat. Plain lines keep it short (section 5: under ~600 tokens). */
export function briefText(brief: PlanBrief): string {
  const people = brief.people
    .map(
      (person) =>
        `- ${person.name}: ${person.skills.length > 0 ? person.skills.join(", ") : "no listed skills"}; ${hoursText(person.hours, brief)}`,
    )
    .join("\n");
  return [
    `What: ${answer(brief.what)}`,
    `For whom: ${answer(brief.users)}`,
    `Must do on day one:\n${list(brief.mustHaves)}`,
    `Nice to have, can wait:\n${list(brief.niceToHaves)}`,
    hasDeadline(brief)
      ? `Deadline: ${brief.deadline.trim()} (${brief.deadlineDays} days)`
      : "Deadline: none given",
    `Team${hasDeadline(brief) && totalHours(brief) > 0 ? ` (${totalHours(brief)} hours in total)` : ""}:\n${people}`,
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
