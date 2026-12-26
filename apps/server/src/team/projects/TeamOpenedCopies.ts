// team-layer: the chats opened from a teammate's copy on this computer (PROJECTS_PLAN.md slice 3),
// in `<stateDir>/team/opened-copies.json`, held in memory after the first read.
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { TeamChatCopyError } from "@t3tools/contracts/teamChatCopy";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Semaphore from "effect/Semaphore";

import * as ServerConfig from "../../config.ts";
import {
  decodeOpenedCopies,
  encodeOpenedCopies,
  type OpenedCopies,
  type OpenedCopy,
  withOpenedCopy,
} from "./openedCopies.ts";
import { replaceError } from "../replaceError.ts";

export class TeamOpenedCopies extends Context.Service<
  TeamOpenedCopies,
  {
    readonly of: (threadId: ThreadId) => Effect.Effect<OpenedCopy | null>;
    readonly save: (threadId: ThreadId, copy: OpenedCopy) => Effect.Effect<void, TeamChatCopyError>;
  }
>()("t3/team/projects/TeamOpenedCopies") {}

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* ServerConfig.ServerConfig;
  const filePath = path.join(config.stateDir, "team", "opened-copies.json");

  let copies: OpenedCopies = decodeOpenedCopies(
    yield* fs.readFileString(filePath).pipe(Effect.orElseSucceed(() => null)),
  );
  const writes = yield* Semaphore.make(1);

  const save = Effect.fn("TeamOpenedCopies.save")(function* (threadId: ThreadId, copy: OpenedCopy) {
    yield* writes.withPermits(1)(
      Effect.gen(function* () {
        const next = withOpenedCopy(copies, threadId, copy);
        yield* writeFileStringAtomically({ filePath, contents: encodeOpenedCopies(next) }).pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, path),
          replaceError(
            () =>
              new TeamChatCopyError({ detail: "The copy could not be saved on this computer." }),
          ),
        );
        copies = next;
      }),
    );
  });

  return TeamOpenedCopies.of({
    of: Effect.fn("TeamOpenedCopies.of")((threadId: ThreadId) =>
      Effect.sync(() => copies.get(threadId) ?? null),
    ),
    save,
  });
});

export const layer = Layer.effect(TeamOpenedCopies, make);
