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

/** `freshId` is for a later project in the folder left behind, which must not see this one's notes. */
export const withMove = (
  folders: SoloFolders,
  move: { readonly from: TeamId; readonly to: TeamId; readonly freshId: TeamId },
): SoloFolders =>
  move.from === move.to
    ? folders
    : { ...folders, [move.to]: keptId(folders, move.from), [move.from]: move.freshId };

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
