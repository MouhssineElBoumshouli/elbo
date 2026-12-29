import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import { checkReportProblem } from "@t3tools/shared/checkReport";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import * as ServerConfig from "../../../config.ts";
import * as McpToolAccess from "../../McpToolAccess.ts";
import * as SavedPictures from "./savedPictures.ts";
import { CheckToolkit } from "./tools.ts";

/** The pictures the browser saved itself; an agent's own file is no proof. */
const browserPictures = Effect.gen(function* () {
  const { browserArtifactsDir } = yield* ServerConfig.ServerConfig;
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const names = yield* fileSystem
    .readDirectory(browserArtifactsDir)
    .pipe(Effect.orElseSucceed(() => []));
  return new Set(names.map((name) => path.join(browserArtifactsDir, name)));
});

const handlers = {
  check_report: McpToolAccess.actsAsCaller((input) =>
    Effect.gen(function* () {
      const pictures = yield* browserPictures;
      const problem = checkReportProblem(input, (picture) =>
        pictures.has(picture) ? (SavedPictures.factsOf(picture) ?? {}) : undefined,
      );
      if (problem !== null) {
        for (const { picture } of [...input.items, input.phone]) {
          if (picture !== undefined) SavedPictures.markAskedToFix(picture);
        }
        return yield* new OrchestratorMcpFailure({ code: "invalid_request", message: problem });
      }
      return {
        checkReport: { items: [...input.items, input.phone] },
        message: "Shown to the person above your reply. Don't repeat it.",
      };
    }),
  ),
} satisfies McpToolAccess.Handlers<typeof CheckToolkit.tools>;

export const layer = McpToolAccess.toLayer(CheckToolkit, handlers);
