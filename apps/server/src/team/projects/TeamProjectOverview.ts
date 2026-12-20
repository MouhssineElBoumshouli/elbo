// team-layer: the project page's goal, instructions and decisions (PROJECTS_PLAN.md slice 1),
// read from this computer's checkout of the team. Read-only.
import {
  type TeamProjectOverviewInput,
  TeamProjectOverviewError,
  type TeamProjectOverviewResult,
  TEAM_DIRECTORY_NAME,
  TEAM_RULEBOOK_FILE_NAME,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { readDecisions } from "../../mcp/toolkits/team/memory.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import { PLAN_DATA_FILE } from "../planning/planSave.ts";
import { localTeamRoot } from "../teamRoot.ts";
import { projectOverview } from "./projectOverview.ts";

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

  const readOrNull = (file: string) =>
    fs.readFileString(file).pipe(Effect.orElseSucceed(() => null));

  const read = Effect.fn("TeamProjectOverview.read")(function* (input: TeamProjectOverviewInput) {
    const root = yield* localTeamRoot(projects, input.teamId).pipe(Effect.provide(fileContext));
    if (Option.isNone(root)) {
      return yield* new TeamProjectOverviewError({
        detail: "This team's project is not open on this computer.",
      });
    }
    const [planText, rulebook, decisions] = yield* Effect.all([
      readOrNull(path.join(root.value, PLAN_DATA_FILE)),
      readOrNull(path.join(root.value, TEAM_DIRECTORY_NAME, TEAM_RULEBOOK_FILE_NAME)),
      readDecisions(root.value).pipe(Effect.provide(fileContext)),
    ]);
    return projectOverview({ planText, rulebook, decisions });
  });

  return TeamProjectOverview.of({ read });
});

export const layer = Layer.effect(TeamProjectOverview, make);
