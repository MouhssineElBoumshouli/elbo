// team-layer: who does a small background job: the model the person already uses for chat titles, or
// a signed-in Codex or Claude when that one cannot run here.
import * as Effect from "effect/Effect";

import * as ProviderInstanceRegistry from "../provider/ProviderInstanceRegistry.ts";
import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import * as ServerSettings from "../serverSettings.ts";
import { pickPlanSeats } from "./planning/planRun.ts";
import { runnerOf } from "./planning/planTurns.ts";

export const makeSmallJobModel = Effect.gen(function* () {
  const settings = yield* ServerSettings.ServerSettingsService;
  const instances = yield* ProviderInstanceRegistry.ProviderInstanceRegistry;
  const providers = yield* ProviderRegistry.ProviderRegistry;

  /** Fails with words for the person. */
  return Effect.fn("team.smallJobModel")(function* () {
    const ready = yield* providers.getProviders;
    const chosen = (yield* settings.getSettings.pipe(
      Effect.mapError(() => "Could not read your settings."),
    )).textGenerationModelSelection;
    const usable = ready.some(
      (provider) =>
        provider.instanceId === chosen.instanceId &&
        provider.enabled &&
        provider.installed &&
        provider.auth.status !== "unauthenticated",
    );
    const run = usable ? runnerOf(yield* instances.getInstance(chosen.instanceId)) : null;
    if (run !== null) return { run, modelSelection: chosen };
    const seat = pickPlanSeats(ready)?.writer;
    const seatRun = seat ? runnerOf(yield* instances.getInstance(seat.instanceId)) : null;
    if (!seat || seatRun === null) {
      return yield* Effect.fail(
        "Connect Codex or Claude first: open Setup and sign in to one of them.",
      );
    }
    return { run: seatRun, modelSelection: { instanceId: seat.instanceId, model: seat.model } };
  });
});
