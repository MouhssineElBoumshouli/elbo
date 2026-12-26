/**
 * Installs the team briefing resolver (team/DESIGN.md D4). Adapters call
 * `readTeamBriefing(threadId)` when they build runtime instructions; this
 * resolves the thread's team the same way the team tools do.
 *
 * No briefing when the session has no `t3-code` MCP server (the agent could
 * not call the tools it names), or when the project is in a team this server
 * cannot use. A project with no team gets the solo briefing.
 *
 * A failure or a slow lookup must never hold up or break a turn: it reuses the
 * thread's last briefing (none if it never had one). Dropping it for one turn
 * would change the cached prompt prefix (OpenCode's system text, Codex's
 * context entry) for that turn and the next (team/VISION.md 6.5).
 */
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { TEAM_DIRECTORY_NAME, TEAM_RULEBOOK_FILE_NAME } from "@t3tools/contracts/team";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { withSharedChat } from "../../../team/projects/sharedChat.ts";
import { TeamCoordinators } from "../../../team/projects/TeamCoordinators.ts";
import { TeamOpenedCopies } from "../../../team/projects/TeamOpenedCopies.ts";
import {
  installTeamBriefingResolver,
  renderSoloBriefing,
  renderTeamBriefing,
  withCoordinatorRole,
} from "../../../team/TeamBriefing.ts";
import { makeTeamResolver } from "./resolve.ts";

const BRIEFING_TIMEOUT = "2 seconds";

export const makeTeamBriefingResolver = Effect.gen(function* () {
  const { resolve } = yield* makeTeamResolver;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const path = yield* Path.Path;
  const fs = yield* FileSystem.FileSystem;
  const coordinators = yield* TeamCoordinators;
  const openedCopies = yield* TeamOpenedCopies; // team-layer
  /** The last briefing each thread got; only "not in a team" removes it. */
  const lastBriefing = new Map<ThreadId, string>();
  const reuseLast = (threadId: ThreadId) => Effect.sync(() => lastBriefing.get(threadId));

  return (threadId: ThreadId): Effect.Effect<string | undefined> =>
    Effect.gen(function* () {
      const mcp = yield* mcpSessions.read(threadId);
      if (mcp === undefined) return undefined;
      return yield* briefingOf(mcp.environmentId, threadId);
    });

  function briefingOf(environmentId: EnvironmentId, threadId: ThreadId) {
    return resolve({ environmentId, threadId }).pipe(
      Effect.flatMap((resolved) =>
        Effect.gen(function* () {
          if (resolved._tag === "NotInTeam") return undefined;
          const { teamFile, member, teamRoot, workingFolder, solo } = resolved.context;
          // A pointer only to a file that is there: an agent sent to a missing file wastes a turn.
          const pointer = (file: string) =>
            fs.exists(path.join(teamRoot, TEAM_DIRECTORY_NAME, file)).pipe(
              Effect.orElseSucceed(() => false),
              Effect.map((exists) =>
                exists
                  ? path.relative(workingFolder, path.join(teamRoot, TEAM_DIRECTORY_NAME, file))
                  : null,
              ),
            );
          const pointers = {
            rulebookPath: yield* pointer(TEAM_RULEBOOK_FILE_NAME),
            planPath: yield* pointer("plan.md"),
          };
          const briefing = solo
            ? renderSoloBriefing(pointers)
            : renderTeamBriefing({
                teamName: teamFile.name,
                memberName: member.displayName,
                ...pointers,
              });
          // team-layer: the project's coordinator chat (PROJECTS_PLAN.md slice 2).
          const withRole = (yield* coordinators.isCoordinator(threadId))
            ? withCoordinatorRole(briefing)
            : briefing;
          // team-layer: a chat opened from a teammate's copy (slice 3).
          return withSharedChat(withRole, yield* openedCopies.of(threadId));
        }),
      ),
      Effect.timeoutOption(BRIEFING_TIMEOUT),
      Effect.flatMap((briefing) => {
        if (Option.isNone(briefing)) {
          return Effect.logWarning(
            `Team briefing reused for this turn: the team lookup took longer than ${BRIEFING_TIMEOUT}.`,
            { threadId },
          ).pipe(Effect.andThen(reuseLast(threadId)));
        }
        if (briefing.value === undefined) {
          lastBriefing.delete(threadId);
          return Effect.undefined;
        }
        lastBriefing.set(threadId, briefing.value);
        return Effect.logInfo("Team briefing added.", { threadId }).pipe(Effect.as(briefing.value));
      }),
      Effect.catch((cause) =>
        Effect.logWarning("Team briefing reused for this turn: the lookup failed.", {
          threadId,
          cause,
        }).pipe(Effect.andThen(reuseLast(threadId))),
      ),
      Effect.catchDefect((defect) =>
        Effect.logWarning("Team briefing reused for this turn: the lookup failed.", {
          threadId,
          defect,
        }).pipe(Effect.andThen(reuseLast(threadId))),
      ),
    );
  }
});

export const TeamBriefingLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const resolver = yield* makeTeamBriefingResolver;
    const uninstall = installTeamBriefingResolver(resolver);
    yield* Effect.addFinalizer(() => Effect.sync(uninstall));
  }),
);
