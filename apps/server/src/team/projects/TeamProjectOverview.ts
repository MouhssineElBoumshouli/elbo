// team-layer: the project page's goal, instructions and decisions (PROJECTS_PLAN.md slice 1),
// read from the project's team folder, and its coordinator chat (slice 2). Read-only.
import { TEAM_DIRECTORY_NAME, TEAM_RULEBOOK_FILE_NAME } from "@t3tools/contracts/team";
import {
  type TeamProjectOverviewInput,
  TeamProjectOverviewError,
  type TeamProjectOverviewResult,
} from "@t3tools/contracts/teamProjects";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { readDecisions } from "../../mcp/toolkits/team/memory.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import { PLAN_DATA_FILE } from "../planning/planSave.ts";
import { findTeamFile } from "../TeamProjectFiles.ts";
import { projectOverview } from "./projectOverview.ts";
import { TeamCoordinators } from "./TeamCoordinators.ts";

export class TeamProjectOverview extends Context.Service<
  TeamProjectOverview,
  {
    readonly read: (
      input: TeamProjectOverviewInput,
    ) => Effect.Effect<TeamProjectOverviewResult, TeamProjectOverviewError>;
  }
>()("t3/team/projects/TeamProjectOverview") {}

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const fileContext = yield* Effect.context<FileSystem.FileSystem | Path.Path>();
  const coordinators = yield* TeamCoordinators;

  const readOrNull = (file: string) =>
    fs.readFileString(file).pipe(Effect.orElseSucceed(() => null));

  const read = Effect.fn("TeamProjectOverview.read")(function* (input: TeamProjectOverviewInput) {
    const project = yield* projects.getById(input.projectId).pipe(Effect.option);
    const workspaceRoot = Option.getOrNull(Option.flatten(project))?.workspaceRoot;
    const found =
      workspaceRoot === undefined
        ? Option.none()
        : yield* findTeamFile(workspaceRoot).pipe(
            Effect.provide(fileContext),
            Effect.orElseSucceed(() => Option.none()),
          );
    if (Option.isNone(found)) {
      return yield* new TeamProjectOverviewError({
        detail: "This project's team files are not on this computer.",
      });
    }
    const root = found.value.teamRoot;
    const [planText, rulebook, decisions] = yield* Effect.all([
      readOrNull(path.join(root, PLAN_DATA_FILE)),
      readOrNull(path.join(root, TEAM_DIRECTORY_NAME, TEAM_RULEBOOK_FILE_NAME)),
      readDecisions(root).pipe(Effect.provide(fileContext)),
    ]);
    return projectOverview({
      planText,
      rulebook,
      decisions,
      coordinatorThreadId: yield* coordinators.coordinatorOf(input.projectId),
    });
  });

  return TeamProjectOverview.of({ read });
});

export const layer = Layer.effect(TeamProjectOverview, make);
