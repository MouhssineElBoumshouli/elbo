// oxlint-disable effecttsgo/effect-fn-opportunity -- team code predates this style rule (v0.1.10 sync).
/**
 * Solo mode (team/WINDOWS_AND_SOLO.md S1, S5): a project without
 * `.team/team.json` still gets memory, notes, claims between the person's own
 * chats and the briefing. It is a team of one kept on this computer: a state
 * repo in T3 home with no `origin`, so nothing is fetched, pushed or polled,
 * and nothing is written into the project.
 *
 * The team id comes from the project folder, so every chat of the project
 * (worktrees included) finds the same state, and `t3 team init` in that
 * folder can make it a team under the same id, notes kept (./soloFolders.ts keeps
 * the id when the project gets another folder): the solo writer
 * file is renamed to the person's GitHub login when the team opens.
 *
 * @module SoloTeam
 */
// oxlint-disable effecttsgo/node-builtin-import -- a synchronous hash of a folder path.
import * as NodeCrypto from "node:crypto";

import { TeamId } from "@t3tools/contracts/team";
import { TeamLogin } from "@t3tools/contracts/teamState";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { folderKey, realFolder } from "../folders.ts";
import { keptId, readSoloFolders, withMove, writeSoloFolders } from "./soloFolders.ts";

/** Who writes a solo team's state. Renamed to the GitHub login when it becomes a team. */
export const SOLO_LOGIN = Schema.decodeSync(TeamLogin)("me");
/** How the person shows in their own solo state ("who" in `team_status`). */
export const SOLO_DISPLAY_NAME = "You";
const SOLO_TEAM_ID_PREFIX = "solo-";

/** The solo team id of a project folder (links already resolved). */
const soloTeamId = (folder: string, platform: NodeJS.Platform) =>
  TeamId.make(
    `${SOLO_TEAM_ID_PREFIX}${NodeCrypto.createHash("sha256")
      .update(folderKey(folder, platform))
      .digest("hex")
      .slice(0, 32)}`,
  );

/** The solo team id of a project folder. `stateDirectory` is `<state dir>/team`. */
export const soloTeamIdOf = (folder: string, stateDirectory: string) =>
  Effect.gen(function* () {
    const ownId = soloTeamId(yield* realFolder(folder), yield* HostProcess.Platform);
    return keptId(yield* readSoloFolders(stateDirectory), ownId);
  });

/** A folder that is gone still sits in one whose links resolve. */
const goneFolder = (folder: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    if (yield* fs.exists(folder)) return yield* realFolder(folder);
    return path.join(yield* realFolder(path.dirname(folder)), path.basename(folder));
  });

/** Keeps a project's tasks and notes when the person points it at another folder. */
export const moveSoloTeam = Effect.fn("SoloTeam.move")(function* (input: {
  readonly from: string;
  readonly to: string;
  readonly stateDirectory: string;
}) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const platform = yield* HostProcess.Platform;
  const left = yield* goneFolder(input.from);
  const from = soloTeamId(left, platform);
  const to = soloTeamId(yield* realFolder(input.to), platform);
  const folders = yield* readSoloFolders(input.stateDirectory);
  const hasTasks = (id: TeamId) =>
    fs.exists(path.join(input.stateDirectory, `${keptId(folders, id)}.git`));
  if (from === to || !(yield* hasTasks(from))) return;
  const toHasTasks = yield* hasTasks(to);
  const freshId = TeamId.make(
    `${SOLO_TEAM_ID_PREFIX}${NodeCrypto.randomBytes(16).toString("hex")}`,
  );
  yield* writeSoloFolders(
    input.stateDirectory,
    withMove(folders, { from, to, freshId, toHasTasks }),
  );
});
