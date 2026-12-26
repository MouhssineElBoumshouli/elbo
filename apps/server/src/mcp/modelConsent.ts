import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import {
  OrchestratorMcpFailure,
  type OrchestratorMcpDelegateTaskInput,
} from "@t3tools/contracts/orchestratorMcp";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import * as Effect from "effect/Effect";
import { askApproval } from "./McpClientInput.ts";

type Selection = Pick<ModelSelection, "instanceId" | "model">;

const approvalState = async (values: readonly unknown[]) => {
  const bytes = new TextEncoder().encode(JSON.stringify(values));
  return Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
};

export const requireModelConsent = Effect.fn("Elbo.requireModelConsent")(function* (
  current: Selection,
  next: Selection,
  runId: string,
  input: OrchestratorMcpDelegateTaskInput,
  runtimeMode?: RuntimeMode,
) {
  if (current.instanceId === next.instanceId && current.model === next.model) return;
  // In full-access mode the user already granted autonomous execution for this thread; skipping
  // MCP elicitation also avoids Antigravity's Go MCP client crashing on empty elicitation forms.
  if (runtimeMode === "full-access") return;
  const sameProvider = current.instanceId === next.instanceId;
  const answer = yield* askApproval({
    key: "delegate-model",
    state: yield* Effect.promise(() => approvalState([runId, current, next, input])),
    message: sameProvider
      ? `Allow one subagent to use ${next.model} on your current ${next.instanceId} provider instead of ${current.model}? Task: ${input.task.slice(0, 240)}`
      : `Allow one subagent to switch providers to ${next.model} (${next.instanceId}) instead of ${current.model} (${current.instanceId})? This uses your separate ${next.instanceId} quota. Task: ${input.task.slice(0, 240)}`,
  });
  if (answer !== "accepted") {
    return yield* new OrchestratorMcpFailure({
      code: "invalid_request",
      message:
        answer === "asked"
          ? "Waiting for your approval to use a different model."
          : answer === "unavailable"
            ? "Using a different model requires your approval, and this client cannot prompt you. No subagent was started. Continue with the current model."
            : "Using a different model requires your approval. No subagent was started. Continue with the current model.",
    });
  }
});

export const requireDesktopConsent = Effect.fn("Elbo.requireDesktopConsent")(function* (
  runId: string,
  input: OrchestratorMcpDelegateTaskInput,
  runtimeMode: RuntimeMode,
) {
  // Full access is the user's standing approval; every narrower mode asks each time.
  if (runtimeMode === "full-access") return;
  const answer = yield* askApproval({
    key: "delegate-desktop",
    state: yield* Effect.promise(() => approvalState([runId, "desktop", input])),
    message: `Allow one subagent to see your screen and use your mouse and keyboard? Task: ${input.task.slice(0, 240)}`,
  });
  if (answer !== "accepted") {
    return yield* new OrchestratorMcpFailure({
      code: "invalid_request",
      message:
        answer === "asked"
          ? "Waiting for your approval to control the desktop."
          : "Controlling the desktop requires your approval. No subagent was started.",
    });
  }
});
