import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { afterEach, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { claudeProgramHooks, installProgramCheck } from "./programCheck.ts";

let uninstall = () => {};
afterEach(() => uninstall());

const chat = (mode: string) => {
  uninstall = installProgramCheck((_thread, command) =>
    Effect.succeed(command.startsWith("kill") ? "This would close AutoStock.exe." : undefined),
  );
  const hook = claudeProgramHooks(ThreadId.make("chat-1"), Effect.runPromise)[0]!.hooks[0]!;
  return async (command: string) => {
    const answer = await hook(
      {
        hook_event_name: "PreToolUse",
        tool_name: "Bash",
        tool_input: { command },
        tool_use_id: "tool-1",
        session_id: "session-1",
        transcript_path: "",
        cwd: "/",
        permission_mode: mode,
      },
      "tool-1",
      { signal: new AbortController().signal },
    );
    return "hookSpecificOutput" in answer &&
      answer.hookSpecificOutput?.hookEventName === "PreToolUse"
      ? answer.hookSpecificOutput.permissionDecision
      : undefined;
  };
};

describe("claudeProgramHooks", () => {
  it("never asks the person on Full access: it tells the agent once, then lets it", async () => {
    const run = chat("bypassPermissions");
    expect(await run("kill 42")).toBe("deny");
    expect(await run("kill 43")).toBe("deny");
    expect(await run("kill 42")).toBeUndefined();
    expect(await run("kill 42")).toBe("deny");
  });

  it("asks the person in the other modes, every time", async () => {
    const run = chat("default");
    expect(await run("kill 42")).toBe("ask");
    expect(await run("kill 42")).toBe("ask");
  });

  it("leaves other commands alone", async () => {
    expect(await chat("bypassPermissions")("npm test")).toBeUndefined();
  });
});
