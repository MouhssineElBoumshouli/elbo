// team-layer: `team_ask_teammate` (PROJECTS_PLAN.md slice 4); ask.ts answers it.
import { TEAM_NOTE_LIMITS } from "@t3tools/contracts/teamNotes";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";

import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { dependencies, NotInTeamResult, TeamToolFailure } from "./toolBase.ts";

export const TeamAskTeammateResult = Schema.Struct({ message: Schema.String });
export type TeamAskTeammateResult = typeof TeamAskTeammateResult.Type;

export const TeamAskTeammateTool = Tool.make("team_ask_teammate", {
  description:
    "Ask one teammate a question for the user, when they write @Name, ask you to check with someone, or agree you need a fact only a teammate knows. The answer arrives later as a message here.",
  parameters: Schema.Struct({
    to: Schema.String.annotate({ description: "The teammate's name or login." }),
    question: Schema.String.annotate({
      description: `The question, in the user's words where possible; at most ${TEAM_NOTE_LIMITS.text} characters.`,
    }),
  }),
  success: Schema.Union([NotInTeamResult, TeamAskTeammateResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Ask a teammate")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);
