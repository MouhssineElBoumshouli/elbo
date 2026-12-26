// oxlint-disable effecttsgo/effect-fn-opportunity -- small steps inside traced ones.
// team-layer: what follows a share: the project's own folder gets it, and the chat's task moves.
import * as Effect from "effect/Effect";

import type * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import type * as TeamService from "../TeamService.ts";
import type { ShareChat } from "./shareChat.ts";
import { followInProjectFolder } from "./shareGit.ts";
import { moveTaskOfShare } from "./taskOfShare.ts";

export const afterShare = (services: {
  readonly orchestrator: Orchestrator.OrchestratorV2["Service"];
  readonly git: GitVcsDriver.GitVcsDriver["Service"];
  readonly teams: TeamService.TeamService["Service"];
}) => {
  const { orchestrator, git, teams } = services;

  /** Left alone while an AI works in it: its files must not change under it. */
  const updateProjectFolder = ({ shell, copy }: ShareChat, commit: string) =>
    Effect.gen(function* () {
      const { threads: chats } = yield* orchestrator.getShellSnapshot();
      const busy = chats.some(
        (other) =>
          other.projectId === shell.projectId &&
          other.worktreePath === null &&
          other.activeRunId !== null,
      );
      if (!busy) yield* followInProjectFolder(git, { ...copy, commit });
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Team share: the project folder stays behind.", { cause }),
      ),
    );

  const moveTask = ({ context }: ShareChat, to: "done" | "in_progress") =>
    moveTaskOfShare(teams, {
      teamId: context.teamFile.teamId,
      memberId: context.member.memberId,
      thread: context.thread,
      to,
    });

  return { updateProjectFolder, moveTask };
};
