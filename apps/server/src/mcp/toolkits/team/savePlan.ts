/**
 * `team_save_plan` (team/PLANNING_FEATURE_PLAN.md section 7): the agent saves a plan from Elbo's
 * planning into the calling thread's project. Without `apply` it only previews; the saving itself
 * is the team's `TeamPlanSave` service, shared with the planning runner.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";

import { readPlanFile } from "../../../team/planning/planFiles.ts";
import type { TeamPlanSave } from "../../../team/planning/planSaveService.ts";
import { projectFile } from "./paths.ts";
import type { TeamContext } from "./resolve.ts";
import { TeamToolError, type TeamSavePlanResult } from "./tools.ts";
import { replaceError } from "../../../team/replaceError.ts";

const MAX_PLAN_FILE_BYTES = 512_000;

export const savePlanFor =
  (planSave: TeamPlanSave["Service"], path: Path.Path, fs: FileSystem.FileSystem) =>
  (
    context: TeamContext,
    input: { readonly planFile: string; readonly apply?: boolean | undefined },
  ) => {
    const apply = input.apply === true;
    const planFile = path.resolve(context.workingFolder, input.planFile);
    return Effect.gen(function* () {
      const file = yield* projectFile(fs, path, context.workingFolder, planFile);
      if (!file) {
        return yield* new TeamToolError({ detail: "Choose a plan file inside this project." });
      }
      const info = yield* fs.stat(file);
      if (info.type !== "File" || Number(info.size) > MAX_PLAN_FILE_BYTES) {
        return yield* new TeamToolError({
          detail: "Choose a regular plan file under 500 KB inside this project.",
        });
      }
      return yield* readPlanFile(file);
    }).pipe(
      Effect.provideService(FileSystem.FileSystem, fs),
      replaceError(
        () => new TeamToolError({ detail: "Choose a readable plan file inside this project." }),
      ),
      Effect.flatMap((plan) =>
        (apply ? planSave.save : planSave.preview)({
          // A "No project" chat's team root is the folder all such chats share.
          teamRoot: context.solo ? context.workingFolder : context.teamRoot,
          teamId: context.teamFile.teamId,
          member: context.member,
          plan,
          tellAgents: true,
        }),
      ),
      Effect.map((outcome): TeamSavePlanResult => ({
        saved: apply,
        summary: apply
          ? `Saved.\n${outcome.text}`
          : `Nothing written yet. Show this to the user, then call again with apply: true to write it.\n${outcome.text}`,
      })),
      Effect.mapError((error) => new TeamToolError({ detail: error.detail })),
    );
  };
