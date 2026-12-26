// oxlint-disable effecttsgo/effect-fn-opportunity -- small reads inside traced steps.
// team-layer: the chat a share is about: which copy it works in, and whether its AI is at rest.
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamShareError } from "@t3tools/contracts/teamShare";
import * as Effect from "effect/Effect";

import type { makeTeamResolver } from "../../mcp/toolkits/team/resolve.ts";
import type * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { sharedBranch } from "./sharedBranch.ts";
import { fail } from "./shareWords.ts";
import { replaceError } from "../replaceError.ts";

export const readShareChats = (deps: {
  readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
  readonly git: GitVcsDriver.GitVcsDriver["Service"];
  readonly environmentId: EnvironmentId;
  readonly resolve: Effect.Success<typeof makeTeamResolver>["resolve"];
}) => {
  /** A team chat with its own copy of a project that has a remote; anything else cannot share. */
  const chatOf = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const shell = yield* deps.orchestrator.getThreadShell(threadId);
      if (shell === null || shell.archivedAt !== null || shell.worktreePath === null) return null;
      const resolved = yield* deps.resolve({ environmentId: deps.environmentId, threadId });
      if (resolved._tag !== "InTeam" || resolved.context.solo) return null;
      const folder = shell.worktreePath;
      const branch = yield* sharedBranch(deps.git, folder);
      return branch === undefined
        ? null
        : { shell, copy: { folder, branch }, context: resolved.context };
    }).pipe(replaceError(() => new TeamShareError({ detail: "This chat could not be read." })));

  /** The chat, once its AI is not in the middle of something. */
  const idleChat = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* chatOf(threadId);
      if (chat === null) return yield* fail("This chat has no copy of a team project to share.");
      if (chat.shell.activeRunId !== null) {
        return yield* fail("The AI is still working. Wait until it is done, or stop it.");
      }
      return chat;
    });
  return { chatOf, idleChat };
};

export type ShareChat = Effect.Success<ReturnType<ReturnType<typeof readShareChats>["idleChat"]>>;

/** Whether the AI ended its last turn by itself, not cut off by a limit, an error or a stop. */
export const finished = (shell: ShareChat["shell"]) =>
  shell.status === "completed" || shell.status === "idle";
