/**
 * The check Claude's PreToolUse hook makes before a shell command runs. `ProgramGuard` installs
 * it, the way `TeamGuard` installs its edit check, so the adapter needs no team layer.
 */
import type { Options as ClaudeQueryOptions } from "@anthropic-ai/claude-agent-sdk";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";

/** What to ask the person before the command runs, or undefined to let it through. Never fails. */
export type ProgramCheck = (
  threadId: ThreadId,
  command: string,
) => Effect.Effect<string | undefined>;

let installedCheck: ProgramCheck | undefined;

export function installProgramCheck(check: ProgramCheck): () => void {
  installedCheck = check;
  return () => {
    if (installedCheck === check) installedCheck = undefined;
  };
}

export const claudeProgramHooks = (
  threadId: ThreadId,
  run: <A>(effect: Effect.Effect<A>) => Promise<A>,
): NonNullable<NonNullable<ClaudeQueryOptions["hooks"]>["PreToolUse"]> => [
  {
    matcher: "Bash|PowerShell",
    hooks: [
      async (input) => {
        if (input.hook_event_name !== "PreToolUse") return {};
        const { command } = input.tool_input as { readonly command?: unknown };
        if (typeof command !== "string" || installedCheck === undefined) return {};
        const reason = await run(installedCheck(threadId, command));
        return reason === undefined
          ? {}
          : {
              hookSpecificOutput: {
                hookEventName: "PreToolUse",
                permissionDecision: "ask",
                permissionDecisionReason: reason,
              },
            };
      },
    ],
  },
];
