// team-layer: "Suggest a sorting" for sidebar profiles: one turn on the model the person already
// uses for small jobs such as chat titles, in an empty folder. Nothing is saved here.
import {
  type TeamSortChatsInput,
  TeamSortChatsError,
  type TeamSortChatsResult,
} from "@t3tools/contracts";
import type * as TextGenerationOperations from "@t3tools/provider-core/server/textGenerationOperations";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as ProviderInstanceRegistry from "../../provider/ProviderInstanceRegistry.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { pickPlanSeats } from "../planning/planRun.ts";
import { runnerOf } from "../planning/planTurns.ts";
import { placesOf, SortReply, sortPrompt } from "./sortChats.ts";

const TIMEOUT_MS = 3 * 60_000;

export class TeamSortChats extends Context.Service<
  TeamSortChats,
  {
    readonly suggest: (
      input: TeamSortChatsInput,
    ) => Effect.Effect<TeamSortChatsResult, TeamSortChatsError>;
  }
>()("t3/team/sorting/TeamSortChats") {}

const fail = (detail: string) => new TeamSortChatsError({ detail });

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const settings = yield* ServerSettings.ServerSettingsService;
  const instances = yield* ProviderInstanceRegistry.ProviderInstanceRegistry;
  const providers = yield* ProviderRegistry.ProviderRegistry;

  /** The small-jobs model, or a signed-in Codex or Claude when that one cannot run here. */
  const pickModel = Effect.fn("TeamSortChats.pickModel")(function* () {
    const ready = yield* providers.getProviders;
    const chosen = (yield* settings.getSettings.pipe(
      Effect.mapError(() => fail("Could not read your settings.")),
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
      return yield* fail("Connect Codex or Claude first: open Setup and sign in to one of them.");
    }
    return { run: seatRun, modelSelection: { instanceId: seat.instanceId, model: seat.model } };
  });

  const suggest = Effect.fn("TeamSortChats.suggest")(function* (input: TeamSortChatsInput) {
    if (input.chats.length === 0 || input.profiles.length === 0) return { places: [] };
    const { run, modelSelection } = yield* pickModel();
    const operation: TextGenerationOperations.Request<typeof SortReply>["operation"] =
      "generateThreadTitle";
    const reply = yield* fs.makeTempDirectoryScoped({ prefix: "elbo-sort-" }).pipe(
      Effect.orDie,
      Effect.flatMap((cwd) =>
        run({
          operation,
          cwd,
          prompt: sortPrompt(input),
          outputSchema: SortReply,
          modelSelection,
          timeoutMs: TIMEOUT_MS,
        }),
      ),
      Effect.scoped,
      Effect.mapError((error) => fail(error.detail)),
    );
    return placesOf(input, reply);
  });

  return TeamSortChats.of({ suggest });
});

export const layer = Layer.effect(TeamSortChats, make);
