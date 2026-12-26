// team-layer: this computer's checkout of a team, found through the projects open here.
import type { TeamId } from "@t3tools/contracts/team";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type * as ProjectService from "../project/ProjectService.ts";
import { findTeamFile } from "./TeamProjectFiles.ts";

/** The folder holding `.team/team.json` for `teamId`, from the first open project inside it. */
export const localTeamRoot = Effect.fn("TeamRoot.localTeamRoot")(function* (
  projects: ProjectService.ProjectService["Service"],
  teamId: TeamId,
) {
  const shells = yield* projects.listShells().pipe(Effect.orElseSucceed(() => []));
  for (const project of shells) {
    const found = yield* findTeamFile(project.workspaceRoot).pipe(
      Effect.orElseSucceed(() => Option.none()),
    );
    if (Option.isSome(found) && found.value.teamFile.teamId === teamId) {
      return Option.some(found.value.teamRoot);
    }
  }
  return Option.none<string>();
});
