import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import { cardItems, type CheckItem, checkReportProblem } from "@t3tools/shared/checkReport";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import * as ServerConfig from "../../../config.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import * as McpToolAccess from "../../McpToolAccess.ts";
import { lastChange } from "./lastChange.ts";
import * as SavedPictures from "./savedPictures.ts";
import { CheckToolkit } from "./tools.ts";

/** The pictures the browser saved itself, by name; an agent's own file is no proof. */
const browserPictures = Effect.gen(function* () {
  const { browserArtifactsDir } = yield* ServerConfig.ServerConfig;
  const fileSystem = yield* FileSystem.FileSystem;
  const names = yield* fileSystem
    .readDirectory(browserArtifactsDir)
    .pipe(Effect.orElseSucceed(() => []));
  return new Set(names);
});

const handlers = {
  check_report: McpToolAccess.actsAsCaller((input) =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const { browserArtifactsDir } = yield* ServerConfig.ServerConfig;
      const { thread } = yield* McpInvocationContext.requireThreadScope(
        yield* McpInvocationContext.McpInvocationContext,
        "check_report",
      );
      const pictures = yield* browserPictures;
      const saved = (item: CheckItem): CheckItem =>
        item.picture === undefined
          ? item
          : { ...item, picture: path.join(browserArtifactsDir, path.basename(item.picture)) };
      const items = input.items.map(saved);
      const phone = saved(input.phone);
      const problem = checkReportProblem(
        { items, phone },
        (picture) =>
          pictures.has(path.basename(picture)) ? (SavedPictures.factsOf(picture) ?? {}) : undefined,
        yield* lastChange(thread.threadId),
      );
      if (problem !== null) {
        for (const { picture } of [...items, phone]) {
          if (picture !== undefined) SavedPictures.markAskedToFix(picture);
        }
        return yield* new OrchestratorMcpFailure({ code: "invalid_request", message: problem });
      }
      return {
        checkReport: { items: cardItems(items, phone) },
        message: "Shown to the person above your reply. Don't repeat it.",
      };
    }),
  ),
} satisfies McpToolAccess.Handlers<typeof CheckToolkit.tools>;

export const layer = McpToolAccess.toLayer(CheckToolkit, handlers);
