/**
 * The check Claude's PreToolUse hook makes before a shell command runs. `ProgramGuard` installs
 * it, the way `TeamGuard` installs its edit check, so the adapter needs no team layer.
 */
import type { Options as ClaudeQueryOptions } from "@anthropic-ai/claude-agent-sdk";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";

/** What is wrong with running the command, or undefined to let it through. Never fails. */
export type ProgramCheck = (
  threadId: ThreadId,
  command: string,
) => Effect.Effect<string | undefined>;

const TOLD_ONCE =
  "Nothing was stopped. If the person asked for exactly this, run the same command again and it goes through. Otherwise stop only what you started, by its own process id.";

let installedCheck: ProgramCheck | undefined;

export function installProgramCheck(check: ProgramCheck): () => void {
  installedCheck = check;
  return () => {
    if (installedCheck === check) installedCheck = undefined;
  };
}

const decision = (permissionDecision: "ask" | "deny", permissionDecisionReason: string) => ({
  hookSpecificOutput: {
    hookEventName: "PreToolUse" as const,
    permissionDecision,
    permissionDecisionReason,
  },
});

/**
 * Full access means the person is never asked: the agent is told once instead, and the same
 * command goes through when it runs it again. Plan mode hides which access the chat has, so it is
 * told there too, and the usual permission flow decides the second time. Other modes ask.
 */
const TELLS_THE_AGENT = new Set(["bypassPermissions", "plan"]);

export const claudeProgramHooks = (
  threadId: ThreadId,
  run: <A>(effect: Effect.Effect<A>) => Promise<A>,
): NonNullable<NonNullable<ClaudeQueryOptions["hooks"]>["PreToolUse"]> => {
  const told = new Set<string>();
  return [
    {
      matcher: "Bash|PowerShell",
      hooks: [
        async (input) => {
          if (input.hook_event_name !== "PreToolUse") return {};
          const { command } = input.tool_input as { readonly command?: unknown };
          if (typeof command !== "string" || installedCheck === undefined) return {};
          if (told.delete(command)) return {};
          const reason = await run(installedCheck(threadId, command));
          if (reason === undefined) return {};
          if (!TELLS_THE_AGENT.has(input.permission_mode ?? "")) return decision("ask", reason);
          told.add(command);
          return decision("deny", `${reason} ${TOLD_ONCE}`);
        },
      ],
    },
  ];
};
