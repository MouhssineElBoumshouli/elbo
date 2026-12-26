// team-layer: each project's coordinator chat on this computer (PROJECTS_PLAN.md slice 2), in
// `<stateDir>/team/coordinators.json`, held in memory after the first read.
import type { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  TeamCoordinatorError,
  type TeamSetCoordinatorInput,
} from "@t3tools/contracts/teamProjects";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Semaphore from "effect/Semaphore";

import * as ServerConfig from "../../config.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import {
  type Coordinators,
  decodeCoordinators,
  encodeCoordinators,
  isCoordinator,
  withCoordinator,
} from "./coordinators.ts";
import { replaceError } from "../replaceError.ts";

export class TeamCoordinators extends Context.Service<
  TeamCoordinators,
  {
    readonly coordinatorOf: (projectId: ProjectId) => Effect.Effect<ThreadId | null>;
    readonly isCoordinator: (threadId: ThreadId) => Effect.Effect<boolean>;
    readonly set: (input: TeamSetCoordinatorInput) => Effect.Effect<void, TeamCoordinatorError>;
  }
>()("t3/team/projects/TeamCoordinators") {}

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* ServerConfig.ServerConfig;
  const projects = yield* ProjectService.ProjectService;
  const filePath = path.join(config.stateDir, "team", "coordinators.json");

  let coordinators: Coordinators = decodeCoordinators(
    yield* fs.readFileString(filePath).pipe(Effect.orElseSucceed(() => null)),
  );
  const writes = yield* Semaphore.make(1);

  const set = Effect.fn("TeamCoordinators.set")(function* (input: TeamSetCoordinatorInput) {
    const project = yield* projects.getById(input.projectId).pipe(Effect.option);
    if (Option.isNone(Option.flatten(project))) {
      return yield* new TeamCoordinatorError({ detail: "This project is not open here." });
    }
    yield* writes.withPermits(1)(
      Effect.gen(function* () {
        const next = withCoordinator(coordinators, input.projectId, input.threadId);
        yield* writeFileStringAtomically({ filePath, contents: encodeCoordinators(next) }).pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, path),
          replaceError(
            () => new TeamCoordinatorError({ detail: "The coordinator could not be saved." }),
          ),
        );
        coordinators = next;
      }),
    );
  });

  return TeamCoordinators.of({
    coordinatorOf: Effect.fn("TeamCoordinators.coordinatorOf")((projectId: ProjectId) =>
      Effect.sync(() => coordinators.get(projectId) ?? null),
    ),
    isCoordinator: Effect.fn("TeamCoordinators.isCoordinator")((threadId: ThreadId) =>
      Effect.sync(() => isCoordinator(coordinators, threadId)),
    ),
    set,
  });
});

export const layer = Layer.effect(TeamCoordinators, make);
