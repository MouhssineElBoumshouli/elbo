/**
 * Team tools (fork-only, see team/DESIGN.md D5). Every agent sees them, so
 * descriptions stay under 40 words and results stay short. A project without
 * `.team/team.json` gets a plain {@link NotInTeamResult}, not an error.
 */
import {
  OrchestrationV2ThreadLaunchWorkspaceStrategy,
  OrchestratorMcpFailure,
  TeamTaskId,
  TeamTaskStatus,
  ThreadId,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";

import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";

// The caller checks (`McpToolAccess`) read the calling thread.
const dependencies = [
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
const TeamToolFailure = Schema.Union([TeamToolError, TeamToolFailedError, OrchestratorMcpFailure]);

export const NotInTeamResult = Schema.Struct({
  inTeam: Schema.Literal(false),
  message: Schema.String,
});
export type NotInTeamResult = typeof NotInTeamResult.Type;

const ClaimSummary = Schema.Struct({
  who: Schema.String,
  /** The claiming thread's task title, or "no task". */
  task: Schema.String,
  /** Where the claimed work is, so the agent knows why it cannot see it. */
  where: Schema.String,
  paths: Schema.Array(Schema.String),
  note: Schema.optionalKey(Schema.String),
});

const TaskSummary = Schema.Struct({
  title: Schema.String,
  status: TeamTaskStatus,
  owner: Schema.optionalKey(Schema.String),
  note: Schema.optionalKey(Schema.String),
});

export const TeamStatusResult = Schema.Struct({
  team: Schema.String,
  you: Schema.String,
  /** Set when the team state could not be read just now: the rest is the last state read. */
  notFresh: Schema.optionalKey(Schema.String),
  /** The rulebook's "Do not touch" list, capped; absent when it has none. */
  doNotTouch: Schema.optionalKey(Schema.Array(Schema.String)),
  yourTask: Schema.NullOr(TaskSummary),
  /** Newest first, capped. */
  tasks: Schema.Array(TaskSummary),
  /** Other threads' claims, newest first, capped. */
  claims: Schema.Array(ClaimSummary),
  yourClaims: Schema.Array(Schema.String),
  /** Teammates' claims that overlap yours, found since you claimed; each told once. */
  lateOverlaps: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Other chats' newest written handoff notes, "who, when: first line", capped; absent when none. */
  handoffs: Schema.optionalKey(Schema.Array(Schema.String)),
  recent: Schema.Array(Schema.String),
  /** How many older items were left out, when any were. */
  omitted: Schema.optionalKey(Schema.String),
});
export type TeamStatusResult = typeof TeamStatusResult.Type;

export const TeamClaimResult = Schema.Struct({
  claimed: Schema.Array(Schema.String),
  released: Schema.Array(Schema.String),
  overlaps: Schema.Array(ClaimSummary),
  /** Teammates' claims that overlap this thread's earlier claims, found since; each told once. */
  lateOverlaps: Schema.optionalKey(Schema.Array(Schema.String)),
  message: Schema.String,
});
export type TeamClaimResult = typeof TeamClaimResult.Type;

export const TeamPlanResult = Schema.Struct({
  planned: Schema.Array(Schema.String),
  overlaps: Schema.Array(ClaimSummary),
  /** Set when a planned file is held by someone else: the user's choice on the warning card. */
  choice: Schema.optionalKey(
    Schema.Literals(["anotherWay", "goAnyway", "wait", "ask", "buildOnTop", "notYet"]),
  ),
  /** Teammates' claims that overlap this thread's earlier claims, found since; each told once. */
  lateOverlaps: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Notes left for agents on the planned files or folders; follow them. Each told once. */
  teamNotes: Schema.optionalKey(Schema.Array(Schema.String)),
  message: Schema.String,
});
export type TeamPlanResult = typeof TeamPlanResult.Type;

export const TeamTaskResult = Schema.Struct({
  task: Schema.NullOr(TaskSummary),
  message: Schema.optionalKey(Schema.String),
});
export type TeamTaskResult = typeof TeamTaskResult.Type;

export const TeamHandoffResult = Schema.Struct({
  saved: Schema.Literal(true),
  words: Schema.Int,
  files: Schema.Array(Schema.String),
  commit: Schema.NullOr(Schema.String),
  /** Set when the note looks unneeded: this thread changed no files and holds no claims. */
  message: Schema.optionalKey(Schema.String),
});
export type TeamHandoffResult = typeof TeamHandoffResult.Type;

const MemoryResult = Schema.Struct({
  /** "automatic note": saved after a turn, not written by the agent; ranked below the rest. */
  kind: Schema.Literals(["handoff", "automatic note", "decision"]),
  says: Schema.String,
  who: Schema.String,
  when: Schema.String,
  files: Schema.Array(Schema.String),
  /** "fresh", or "maybe outdated: …", "not merged yet: …" or "unknown: …" with why (D7). */
  freshness: Schema.String,
  /** Decisions: the file it came from. */
  source: Schema.optionalKey(Schema.String),
});

export const TeamMemorySearchResult = Schema.Struct({
  /** Best matches first, then newest, capped. */
  results: Schema.Array(MemoryResult),
  message: Schema.optionalKey(Schema.String),
});
export type TeamMemorySearchResult = typeof TeamMemorySearchResult.Type;

const PathList = Schema.Array(Schema.String).annotate({
  description: "Project-relative or full paths inside the project.",
});

const TeamStatusTool = Tool.make("team_status", {
  description:
    "See your team: open tasks, who claimed which paths, the newest handoff notes, what the rulebook says not to touch, and recent activity. Call before starting work.",
  success: Schema.Union([NotInTeamResult, TeamStatusResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Team status")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamPlanTool = Tool.make("team_plan", {
  description:
    "Only in a team project (team_context in your instructions): before your first edit for a task, list every file you expect to change. Claims them, checks others' claims, and shows the user your plan. Call again if it changes.",
  parameters: Schema.Struct({
    files: PathList,
    note: Schema.optional(Schema.String.annotate({ description: "The task, in a few words." })),
  }),
  success: Schema.Union([NotInTeamResult, TeamPlanResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Plan files to change")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamClaimTool = Tool.make("team_claim", {
  description:
    "Claim more files or folders mid-task; returns overlaps with others' claims. Claims last until your work merges or this thread is archived: don't release when done. release: true only if the user drops the work.",
  parameters: Schema.Struct({
    paths: Schema.optional(PathList),
    note: Schema.optional(Schema.String.annotate({ description: "Why, in a few words." })),
    release: Schema.optional(
      Schema.Boolean.annotate({
        description: "Releases the paths, or all your claims without paths.",
      }),
    ),
  }),
  success: Schema.Union([NotInTeamResult, TeamClaimResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Claim or release team paths")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamTaskTool = Tool.make("team_task", {
  description:
    "Read this thread's task. Pass status or note to update it. With no task yet, pass title to create one for this thread.",
  parameters: Schema.Struct({
    title: Schema.optional(Schema.String),
    status: Schema.optional(TeamTaskStatus),
    note: Schema.optional(Schema.String.annotate({ description: "Empty string clears it." })),
  }),
  success: Schema.Union([NotInTeamResult, TeamTaskResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Team task")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamHandoffTool = Tool.make("team_handoff", {
  description:
    "Save a handoff note after editing files, or when the user stops work partway: what changed, what is left, risks. Not after only answering questions. Max 150 words. The current commit is added for you.",
  parameters: Schema.Struct({
    // "summary", not "changed": Claude Code defers MCP tools, so Claude often calls
    // before reading the schema; it guesses "summary", and read "changed" as a file list.
    summary: Schema.String.annotate({ description: "What changed, in words." }),
    left: Schema.optional(Schema.String),
    risks: Schema.optional(Schema.String),
    files: Schema.optional(PathList),
  }),
  success: Schema.Union([NotInTeamResult, TeamHandoffResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Team handoff note")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamMemorySearchTool = Tool.make("team_memory_search", {
  description:
    "Search the team's handoff notes, automatic notes and decisions by keywords or file paths. Returns up to 5 short matches, each marked fresh, maybe outdated, not merged yet, or unknown for your copy, with why.",
  parameters: Schema.Struct({
    query: Schema.String.annotate({ description: "A few keywords or file paths." }),
  }),
  success: Schema.Union([NotInTeamResult, TeamMemorySearchResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Search team memory")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

export const TeamSetupCheckResult = Schema.Struct({
  /** One line per row: what works, what doesn't, and the button that fixes it. */
  summary: Schema.String,
});
export type TeamSetupCheckResult = typeof TeamSetupCheckResult.Type;

// team-layer: Check my setup (WINDOWS_RELEASE_PLAN.md section 4a).
const TeamSetupCheckTool = Tool.make("team_setup_check", {
  description:
    "Check this computer's setup: AI agents installed and signed in, Codex tools needing sign-in, Git and the GitHub CLI. Each problem names the app button that fixes it; tell the user that button, not a command.",
  success: TeamSetupCheckResult,
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Check my setup")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

export const TeamSavePlanResult = Schema.Struct({
  saved: Schema.Boolean,
  /** Every file, Code rules line and task the save writes (or wrote), as plain lines. */
  summary: Schema.String,
});
export type TeamSavePlanResult = typeof TeamSavePlanResult.Type;

// team-layer: planning slice 3 (PLANNING_FEATURE_PLAN.md section 7).
const TeamSavePlanTool = Tool.make("team_save_plan", {
  description:
    "Save a plan from Elbo's planning (its plan.json) into this project: .team/plan.md, decision files, rulebook code rules, team tasks, and Elbo's section in AGENTS.md (with @AGENTS.md in CLAUDE.md). Without apply it only previews; show the user first.",
  parameters: Schema.Struct({
    planFile: Schema.String.annotate({ description: "Path to the plan.json." }),
    apply: Schema.optional(
      Schema.Boolean.annotate({ description: "True writes; leave it out to preview." }),
    ),
  }),
  success: Schema.Union([NotInTeamResult, TeamSavePlanResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Save project plan")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

// team-layer: the coordinator's view of the project's parts (PROJECTS_PLAN.md slice 2).
export const TeamPart = Schema.Struct({
  taskId: TeamTaskId,
  title: Schema.String,
  status: TeamTaskStatus,
  /** Display name. */
  owner: Schema.NullOr(Schema.String),
  /** Only a chat on this computer; a teammate's chat is not reachable from here. */
  chat: Schema.NullOr(Schema.Struct({ threadId: ThreadId })),
  paths: Schema.Array(Schema.String),
  detail: Schema.NullOr(Schema.String),
  /** Set only for a part not started yet: the first message of its chat. */
  startMessage: Schema.NullOr(Schema.String),
});
export type TeamPart = typeof TeamPart.Type;

export const TeamPartsResult = Schema.Struct({
  parts: Schema.Array(TeamPart),
  /** Pass as-is to `t3_thread_launch`; null when the project has no branch to start from. */
  startIn: Schema.NullOr(OrchestrationV2ThreadLaunchWorkspaceStrategy),
});
export type TeamPartsResult = typeof TeamPartsResult.Type;

const TeamPartsTool = Tool.make("team_parts", {
  description:
    "List this project's parts (team tasks), oldest first: status, owner, its chat on this computer, folders and details. startMessage is the first message for the chat of a part not started yet; startIn is the workspaceStrategy for that chat.",
  success: Schema.Union([NotInTeamResult, TeamPartsResult]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Project parts")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

const TeamAssignPartTool = Tool.make("team_assign_part", {
  description:
    "After starting a part's chat with t3_thread_launch, link the part to that chat and make you its owner. Refused for a done part, one already linked to another chat, or a chat outside this project.",
  parameters: Schema.Struct({ taskId: TeamTaskId, threadId: ThreadId }),
  success: Schema.Union([NotInTeamResult, TeamPart]),
  failure: TeamToolFailure,
  dependencies,
})
  .annotate(Tool.Title, "Assign a part to a chat")
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false)
  // Acts as the calling thread: outside MCP clients are not offered it.
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenFromOutsideClients);

export const TeamToolkit = Toolkit.make(
  TeamStatusTool,
  TeamPlanTool,
  TeamClaimTool,
  TeamTaskTool,
  TeamHandoffTool,
  TeamMemorySearchTool,
  TeamSetupCheckTool,
  TeamSavePlanTool,
  TeamPartsTool,
  TeamAssignPartTool,
);
