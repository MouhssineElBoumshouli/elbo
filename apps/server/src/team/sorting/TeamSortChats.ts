// team-layer: "Suggest a sorting" for sidebar profiles: one turn on the model the person already
// uses for small jobs such as chat titles, in an empty folder. Nothing is saved here.
import {
  type TeamSortChatsInput,
  TeamSortChatsError,
  type TeamSortChatsResult,
} from "@t3tools/contracts/sidebarProfiles";
import type * as TextGenerationOperations from "@t3tools/provider-core/server/textGenerationOperations";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { makeSmallJobModel } from "../smallJobModel.ts";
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
  const pickModel = yield* makeSmallJobModel;

  const suggest = Effect.fn("TeamSortChats.suggest")(function* (input: TeamSortChatsInput) {
    if (input.chats.length === 0 || input.profiles.length === 0) return { places: [] };
    const { run, modelSelection } = yield* pickModel().pipe(Effect.mapError(fail));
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
