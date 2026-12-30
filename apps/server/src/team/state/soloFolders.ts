// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: a solo team's id comes from its project folder. When the person points the project at
// another folder, this list keeps the id, so the tasks and notes come along.
import type { TeamId } from "@t3tools/contracts/team";
import { TeamId as TeamIdSchema } from "@t3tools/contracts/team";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

/** By the id a folder's own name gives, the id its state is kept under. */
export type SoloFolders = Readonly<Record<string, TeamId>>;

const FILE = "solo-folders.json";
const SoloFoldersJson = Schema.fromJsonString(Schema.Record(Schema.String, TeamIdSchema));
const decode = Schema.decodeEffect(SoloFoldersJson);
const encode = Schema.encodeEffect(SoloFoldersJson);

export const keptId = (folders: SoloFolders, ownId: TeamId): TeamId => folders[ownId] ?? ownId;

/** Where the id of a folder waits while a project from elsewhere sits in it. */
const waiting = (ownId: TeamId) => `before:${ownId}`;

/**
 * The project's id goes with it. The folder left behind gets back the tasks it had before, else
 * `freshId`: a later project there must not see this one's.
 */
export const withMove = (
  folders: SoloFolders,
  move: {
    readonly from: TeamId;
    readonly to: TeamId;
    readonly freshId: TeamId;
    /** Whether the new folder already has tasks, of a project that was there before. */
    readonly toHasTasks: boolean;
  },
): SoloFolders => {
  if (move.from === move.to) return folders;
  const { [waiting(move.from)]: before, ...rest } = folders;
  return {
    ...rest,
    ...(move.toHasTasks ? { [waiting(move.to)]: keptId(folders, move.to) } : {}),
    [move.to]: keptId(folders, move.from),
    [move.from]: before ?? move.freshId,
  };
};

export const readSoloFolders = (stateDirectory: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    return yield* fs.readFileString(path.join(stateDirectory, FILE)).pipe(
      Effect.flatMap(decode),
      Effect.orElseSucceed((): SoloFolders => ({})),
    );
  });

export const writeSoloFolders = (stateDirectory: string, folders: SoloFolders) =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    yield* writeFileStringAtomically({
      filePath: path.join(stateDirectory, FILE),
      contents: yield* encode(folders),
    });
  });
