// team-layer: what this server remembers about each chat's share, in `<stateDir>/team/shares.json`.
// Only what cannot be read back from Git: a version being fitted together, or the last share.
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

const FittingRecord = Schema.TaggedStruct("Fitting", {
  /** The shared version, and the chat's work before it: "stop" goes back to it. */
  base: Schema.String,
  work: Schema.String,
  files: Schema.Array(Schema.String),
  others: Schema.Array(Schema.String),
  /** The chat's latest run when the fitting began: a newer one that ended has the result. */
  runBefore: Schema.NullOr(Schema.String),
});
export type FittingRecord = typeof FittingRecord.Type;

const ShareRecord = Schema.Union([
  FittingRecord,
  Schema.TaggedStruct("Shared", { commit: Schema.String }),
]);
type ShareRecord = typeof ShareRecord.Type;

const RecordsFile = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(1),
    chats: Schema.Array(Schema.Struct({ threadId: ThreadId, record: ShareRecord })),
  }),
);
const encode = Schema.encodeEffect(RecordsFile);
const decode = Schema.decodeUnknownEffect(RecordsFile);

export const openShareRecords = Effect.fn("TeamShare.records")(function* (stateDir: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const context = yield* Effect.context<FileSystem.FileSystem | Path.Path>();
  const filePath = path.join(stateDir, "team", "shares.json");
  const saved = yield* fs.readFileString(filePath).pipe(
    Effect.flatMap(decode),
    Effect.map((file) => file.chats),
    Effect.orElseSucceed(() => []),
  );
  const records = new Map<ThreadId, ShareRecord>(
    saved.map((entry) => [entry.threadId, entry.record]),
  );
  const save = Effect.suspend(() =>
    encode({
      version: 1,
      chats: [...records].map(([threadId, record]) => ({ threadId, record })),
    }),
  ).pipe(
    Effect.flatMap((contents) => writeFileStringAtomically({ filePath, contents })),
    Effect.provide(context),
    Effect.catchCause((cause) => Effect.logWarning("Team shares could not be saved.", { cause })),
  );
  return {
    get: (threadId: ThreadId) => records.get(threadId),
    set: (threadId: ThreadId, record: ShareRecord) =>
      Effect.suspend(() => {
        records.set(threadId, record);
        return save;
      }),
    remove: (threadId: ThreadId) =>
      Effect.suspend(() => (records.delete(threadId) ? save : Effect.void)),
  };
});
