// team-layer: the finish line (team/FINISH_LINE.md, Part D): `.team/later.md` and the "Shipped"
// line in `.team/plan.md`, read and written in the project's team folder (or the project, solo).
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamId } from "@t3tools/contracts/team";
import {
  type TeamFinishLineState,
  TeamPlanningError,
  type TeamSaveForLaterInput,
  type TeamSetShippedInput,
} from "@t3tools/contracts/teamPlanning";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as ProjectService from "../../project/ProjectService.ts";
import { findTeamFile } from "../TeamProjectFiles.ts";
import { TeamService } from "../TeamService.ts";
import {
  LATER_FILE,
  laterIdeas,
  planTaskProgress,
  shippedOn,
  withLaterIdea,
  withShipped,
} from "./finishLine.ts";
import { PLAN_FILE, TASK_NOTE_START } from "./planSave.ts";

export class TeamFinishLine extends Context.Service<
  TeamFinishLine,
  {
    readonly state: (projectId: ProjectId) => Effect.Effect<TeamFinishLineState, TeamPlanningError>;
    readonly saveForLater: (
      input: TeamSaveForLaterInput,
    ) => Effect.Effect<TeamFinishLineState, TeamPlanningError>;
    readonly setShipped: (
      input: TeamSetShippedInput,
    ) => Effect.Effect<TeamFinishLineState, TeamPlanningError>;
  }
>()("t3/team/planning/TeamFinishLine") {}

const fail = (detail: string) => new TeamPlanningError({ detail });

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const teams = yield* TeamService;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const fileContext = yield* Effect.context<FileSystem.FileSystem | Path.Path>();

  const rootOf = Effect.fn("TeamFinishLine.rootOf")(function* (projectId: ProjectId) {
    const project = yield* projects.getById(projectId).pipe(
      Effect.mapError(() => fail("Could not read the project.")),
      Effect.flatMap((found) =>
        Effect.fromOption(found).pipe(Effect.mapError(() => fail("This project was not found."))),
      ),
    );
    const team = yield* findTeamFile(project.workspaceRoot).pipe(
      Effect.provide(fileContext),
      Effect.orElseSucceed(() => Option.none()),
    );
    return Option.isSome(team)
      ? { root: team.value.teamRoot, teamId: Option.some(team.value.teamFile.teamId) }
      : { root: project.workspaceRoot, teamId: Option.none<TeamId>() };
  });

  const read = (file: string) => fs.readFileString(file).pipe(Effect.orElseSucceed(() => null));

  const state = Effect.fn("TeamFinishLine.state")(function* (projectId: ProjectId) {
    const { root, teamId } = yield* rootOf(projectId);
    const tasks = Option.isSome(teamId)
      ? yield* teams.listTasks(teamId.value).pipe(Effect.orElseSucceed(() => []))
      : [];
    return {
      ideas: laterIdeas(yield* read(path.join(root, LATER_FILE))),
      shippedOn: shippedOn(yield* read(path.join(root, PLAN_FILE))),
      planTasks: planTaskProgress(tasks, TASK_NOTE_START),
    };
  });

  const today = DateTime.now.pipe(Effect.map((now) => DateTime.formatIso(now).slice(0, 10)));

  const saveForLater = Effect.fn("TeamFinishLine.saveForLater")(function* (
    input: TeamSaveForLaterInput,
  ) {
    const file = path.join((yield* rootOf(input.projectId)).root, LATER_FILE);
    const next = withLaterIdea(yield* read(file), input.idea, yield* today);
    yield* fs.makeDirectory(path.dirname(file), { recursive: true }).pipe(Effect.ignore);
    yield* fs
      .writeFileString(file, next)
      .pipe(Effect.mapError((error) => fail(`Could not save it: ${error.message}`)));
    return yield* state(input.projectId);
  });

  const setShipped = Effect.fn("TeamFinishLine.setShipped")(function* (input: TeamSetShippedInput) {
    const file = path.join((yield* rootOf(input.projectId)).root, PLAN_FILE);
    const plan = yield* read(file);
    if (plan === null) return yield* fail("Save the plan first: there is no .team/plan.md yet.");
    yield* fs
      .writeFileString(file, withShipped(plan, input.shipped ? yield* today : null))
      .pipe(Effect.mapError((error) => fail(`Could not write the plan: ${error.message}`)));
    return yield* state(input.projectId);
  });

  return TeamFinishLine.of({ state, saveForLater, setShipped });
});

export const layer = Layer.effect(TeamFinishLine, make);
