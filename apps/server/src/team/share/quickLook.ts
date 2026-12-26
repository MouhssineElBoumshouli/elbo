// oxlint-disable effecttsgo/effect-fn-opportunity -- one step inside a traced one.
// team-layer: the combined version as the bar shows it, with what of others' work is not in it.
import type { TeamShareView } from "@t3tools/contracts/teamShare";
import * as Effect from "effect/Effect";

import type * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { fitDropsLines, fitLeavesOut } from "./fitKeeps.ts";
import { finished, type ShareChat } from "./shareChat.ts";
import type { FittingRecord } from "./shareRecords.ts";
import { asShareError } from "./shareWords.ts";

/** The bar has room for these; the rest is in the chat's changes. */
const SHOWN_DROPPED = 3;
const DROPPED_LINE_CHARS = 120;

export const quickLook = (
  git: GitVcsDriver.GitVcsDriver["Service"],
  input: { readonly chat: ShareChat; readonly record: FittingRecord },
) =>
  Effect.gen(function* () {
    const { shell, copy } = input.chat;
    const { base, work, others, files: clashes } = input.record;
    const sides = { folder: copy.folder, base, work };
    const { replaced, lost, rest } = yield* fitLeavesOut(git, { ...sides, clashes });
    const dropped = yield* fitDropsLines(git, { ...sides, files: rest });
    return {
      _tag: "QuickLook",
      others,
      finished: finished(shell),
      ...(replaced.length === 0 ? {} : { replaced }),
      ...(lost.length === 0 ? {} : { lost }),
      ...(dropped.length === 0
        ? {}
        : {
            dropped: dropped.slice(0, SHOWN_DROPPED).map(({ file, line }) => ({
              file,
              line: line.slice(0, DROPPED_LINE_CHARS),
            })),
          }),
    } satisfies TeamShareView;
  }).pipe(Effect.mapError(asShareError));
