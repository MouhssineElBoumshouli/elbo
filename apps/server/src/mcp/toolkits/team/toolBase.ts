/**
 * What every team tool shares (fork-only): the caller checks, the failures and the not-in-team
 * answer. Apart from tools.ts so a tool can be declared in its own file without an import cycle.
 */
import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import * as Schema from "effect/Schema";

import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";

// The caller checks (`McpToolAccess`) read the calling thread.
export const dependencies = [
  McpInvocationContext.McpInvocationContext,
  ThreadManagementService.ThreadManagementService,
];

/** A problem the agent can fix or report, shown to it as is. */
export class TeamToolError extends Schema.TaggedError<TeamToolError>()("TeamToolError", {
  detail: Schema.String,
}) {
  override get message(): string {
    return this.detail;
  }
}

/** A server-side failure; the cause stays out of the agent's view. */
export class TeamToolFailedError extends Schema.TaggedError<TeamToolFailedError>()(
  "TeamToolFailedError",
  { operation: Schema.String, cause: Schema.Defect() },
) {
  override get message(): string {
    return `Team ${this.operation} failed on the server.`;
  }
}

// `OrchestratorMcpFailure`: a caller the tool refuses (not a T3 chat, or its run is not live).
export const TeamToolFailure = Schema.Union([
  TeamToolError,
  TeamToolFailedError,
  OrchestratorMcpFailure,
]);

export const NotInTeamResult = Schema.Struct({
  inTeam: Schema.Literal(false),
  message: Schema.String,
});
export type NotInTeamResult = typeof NotInTeamResult.Type;
