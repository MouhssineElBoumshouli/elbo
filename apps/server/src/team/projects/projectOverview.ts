// team-layer: the project page's content from the team's `.team` files (PROJECTS_PLAN.md slice 1).
// Pure; TeamProjectOverview.ts reads the files.
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamPlanBrief } from "@t3tools/contracts/teamPlanning";
import type {
  TeamProjectDecision,
  TeamProjectOverviewResult,
} from "@t3tools/contracts/teamProjects";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { MemoryEntry } from "../../mcp/toolkits/team/memory.ts";
import { TEAM_RULEBOOK_TEMPLATE } from "../TeamProjectFiles.ts";

/** Enough for any rulebook kept under its word limit; a longer one is cut, not refused. */
export const INSTRUCTIONS_MAX_CHARS = 8_000;

// Only the brief: the page needs none of the plan itself, and an older plan.json still decodes.
const decodeBrief = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ brief: TeamPlanBrief })),
);

const textOrNull = (text: string | undefined | null) => {
  const trimmed = text?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
};

// Older plans saved the unit alone (" weeks") when no amount was given: that is no deadline.
const UNIT_ALONE = /^(day|week|month)s?$/iu;
const deadlineOrNull = (text: string | undefined) => {
  const deadline = textOrNull(text);
  return deadline !== null && UNIT_ALONE.test(deadline) ? null : deadline;
};

const cut = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`;

function decisionOf(entry: MemoryEntry): TeamProjectDecision | null {
  if (entry.source === undefined) return null;
  // A decision file without a status predates shared plans: it was in force when written.
  const status = entry.status ?? "";
  if (status !== "" && status !== "active" && status !== "proposed") return null;
  return {
    title: entry.title ?? entry.source,
    picked: textOrNull(entry.picked),
    file: entry.source,
    status: status === "proposed" ? "proposed" : "active",
    who: entry.who,
    date: entry.whenLabel === "unknown" ? null : entry.whenLabel,
  };
}

export function projectOverview(input: {
  readonly planText: string | null;
  readonly rulebook: string | null;
  readonly decisions: ReadonlyArray<MemoryEntry>;
  readonly coordinatorThreadId: ThreadId | null;
}): TeamProjectOverviewResult {
  const brief = Option.getOrNull(
    input.planText === null ? Option.none() : decodeBrief(input.planText),
  )?.brief;
  const written = textOrNull(input.rulebook);
  // The untouched template is a form to fill in, not the team's instructions.
  const instructions = written === TEAM_RULEBOOK_TEMPLATE.trim() ? null : written;
  return {
    goal: textOrNull(brief?.what),
    lead: textOrNull(brief?.lead),
    deadline: deadlineOrNull(brief?.deadline),
    instructions: instructions === null ? null : cut(instructions, INSTRUCTIONS_MAX_CHARS),
    decisions: input.decisions
      .flatMap((entry) => {
        const decision = decisionOf(entry);
        return decision === null ? [] : [decision];
      })
      .toSorted((a, b) => b.file.localeCompare(a.file)),
    coordinatorThreadId: input.coordinatorThreadId,
  };
}
