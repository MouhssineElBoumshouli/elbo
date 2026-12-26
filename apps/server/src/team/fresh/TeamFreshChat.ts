// team-layer: "Fresh start". The note is written by a small model from the saved
// messages, not by the chat itself: a turn there would re-read the whole conversation, at full
// price once its cache is cold.
import {
  TeamFreshChatError,
  type TeamWriteFreshNoteInput,
  type TeamWriteFreshNoteResult,
} from "@t3tools/contracts/teamFreshChat";
import type * as TextGenerationOperations from "@t3tools/provider-core/server/textGenerationOperations";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import {
  readInheritedHandoffItems,
  visibleConversationItems,
} from "../../orchestration-v2/ContextHandoffService.ts";
import * as ProjectionStore from "../../orchestration-v2/ProjectionStore.ts";
import { makeSmallJobModel } from "../smallJobModel.ts";
import {
  changedFiles,
  FreshNoteReply,
  noteFromReply,
  noteInput,
  notePrompt,
  quotedNote,
} from "./freshNote.ts";

const TIMEOUT_MS = 2 * 60_000;

export class TeamFreshChat extends Context.Service<
  TeamFreshChat,
  {
    readonly writeNote: (
      input: TeamWriteFreshNoteInput,
    ) => Effect.Effect<TeamWriteFreshNoteResult, TeamFreshChatError>;
  }
>()("t3/team/fresh/TeamFreshChat") {}

const fail = (detail: string) => new TeamFreshChatError({ detail });

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const projections = yield* ProjectionStore.ProjectionStoreV2;
  const pickModel = yield* makeSmallJobModel;

  /** In an empty folder, so the provider reads no project's instructions. */
  const askModel = Effect.fn("TeamFreshChat.askModel")(function* (prompt: string) {
    const { run, modelSelection } = yield* pickModel();
    const operation: TextGenerationOperations.Request<typeof FreshNoteReply>["operation"] =
      "generateThreadTitle";
    return yield* fs.makeTempDirectoryScoped({ prefix: "elbo-note-" }).pipe(
      Effect.orDie,
      Effect.flatMap((cwd) =>
        run({
          operation,
          cwd,
          prompt,
          outputSchema: FreshNoteReply,
          modelSelection,
          timeoutMs: TIMEOUT_MS,
        }),
      ),
      Effect.scoped,
    );
  });

  const writeNote = Effect.fn("TeamFreshChat.writeNote")(function* (
    input: TeamWriteFreshNoteInput,
  ) {
    const source = yield* Effect.gen(function* () {
      const records = yield* projections.getThreadRecords(input.threadId, [
        "runs",
        "attempts",
        "turnItems",
      ]);
      // A chat copied from another one shows, and knows, that one's messages too.
      const inherited = yield* readInheritedHandoffItems(projections, records.thread);
      return noteInput(records.thread.title, [
        // Parts too old to fit in a handoff come without their text.
        ...inherited.flatMap((item) => ("unread" in item ? [] : [item])),
        ...visibleConversationItems(records, records.turnItems),
      ]);
    }).pipe(Effect.mapError(() => fail("This chat could not be read.")));
    const quoted = quotedNote(source);
    if (quoted === null) return yield* fail("This chat has no messages to continue from yet.");
    // The last fresh start never got an answer, so its own note is still the right one.
    if (quoted === source.earlierNote) return { note: quoted, quoted: false };
    const written = yield* askModel(notePrompt(source)).pipe(
      Effect.map((reply) => noteFromReply(reply, changedFiles(source.items))),
      Effect.catch((cause) =>
        Effect.logWarning("The note for a fresh start was not written; quoting instead.", {
          threadId: input.threadId,
          cause,
        }).pipe(Effect.as(null)),
      ),
    );
    return written === null ? { note: quoted, quoted: true } : { note: written, quoted: false };
  });

  return TeamFreshChat.of({ writeNote });
});

export const layer = Layer.effect(TeamFreshChat, make).pipe(Layer.provide(ProjectionStore.layer));
