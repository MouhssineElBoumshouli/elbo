// team-layer: chat copies in the team state (PROJECTS_PLAN.md slice 3), each its own file next to
// the writer files. GitTeamService calls these holding the team's lock for writes.
import type { TeamStateChatCopy } from "@t3tools/contracts/teamChatCopy";
import * as Effect from "effect/Effect";

import {
  chatCopyPath,
  encodeChatCopy,
  expiredOwnCopyPaths,
  parseChatCopies,
} from "../projects/chatCopies.ts";
import type * as TeamStateRepo from "./TeamStateRepo.ts";

/**
 * Saves the copy and drops this server's expired ones; the next sync removes those from the shared
 * tree too (./ownedFolders.ts).
 */
export const saveChatCopyFile = Effect.fn("saveChatCopyFile")(function* (
  repo: TeamStateRepo.TeamStateRepo,
  input: {
    readonly environmentId: string;
    readonly copy: TeamStateChatCopy;
    readonly nowMs: number;
  },
) {
  const { files } = yield* repo.read;
  const mine = { login: input.copy.from, environmentId: input.environmentId };
  for (const path of expiredOwnCopyPaths(files, mine, input.nowMs)) yield* repo.removeMine(path);
  yield* repo.saveMine(
    chatCopyPath(input.copy.from, input.environmentId, input.copy.copyId),
    encodeChatCopy(input.copy),
  );
});

export const readChatCopies = (repo: TeamStateRepo.TeamStateRepo, nowMs: number) =>
  repo.read.pipe(Effect.map(({ files }) => parseChatCopies(files, nowMs)));
