import { assert, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import { vi } from "vite-plus/test";
import * as Client from "./McpClientInput.ts";
import { requireModelConsent } from "./modelConsent.ts";

const current = { instanceId: ProviderInstanceId.make("codex"), model: "a" };
const task = { task: "Check the layout" };
it.effect("same model can continue without an approval client", () =>
  requireModelConsent(current, current, "run", task),
);
it.effect("full-access threads can delegate across models without elicitation", () =>
  requireModelConsent(
    current,
    { instanceId: ProviderInstanceId.make("other"), model: "b" },
    "run",
    task,
    "full-access",
  ),
);
it.effect("a different model or provider cannot proceed without a prompt", () =>
  Effect.gen(function* () {
    for (const next of [
      { ...current, model: "b" },
      { ...current, instanceId: ProviderInstanceId.make("other") },
    ]) {
      const failure = yield* Effect.flip(requireModelConsent(current, next, "run", task));
      assert.include(failure.message, "requires your approval");
    }
  }),
);

it.effect("only an accepted request permits a different model", () =>
  Effect.gen(function* () {
    const prompt = vi.spyOn(Client, "askApproval");
    try {
      const next = { ...current, model: "b" };
      for (const answer of ["declined", "unconfirmed", "asked", "unavailable"] as const) {
        prompt.mockReturnValueOnce(Effect.succeed(answer));
        yield* Effect.flip(requireModelConsent(current, next, "run", task));
      }
      prompt.mockReturnValueOnce(Effect.succeed("accepted"));
      yield* requireModelConsent(current, next, "otherRun", task);
      assert.notEqual(prompt.mock.calls[0]![0].state, prompt.mock.calls[4]![0].state);
    } finally {
      prompt.mockRestore();
    }
  }),
);
