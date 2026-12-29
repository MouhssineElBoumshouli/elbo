import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import type {
  PreviewAutomationSnapshot,
  PreviewAutomationStatus,
} from "@t3tools/contracts/previewAutomation";
import type { PreviewTabId } from "@t3tools/contracts/preview";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import type * as ServerConfig from "../../../config.ts";
import type * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as McpToolAccess from "../../McpToolAccess.ts";
import type * as PreviewAutomationBroker from "../../PreviewAutomationBroker.ts";
import { saveScreenshot } from "../../browserPictures.ts";
import type * as SecureRandom from "effect/crypto/SecureRandom";
import { invokeTargeted } from "../preview/handlers.ts";
import * as SavedPictures from "./savedPictures.ts";
import {
  decisiveStep,
  noticed,
  operationOf,
  type Screen,
  SCREENS,
  type TryStep,
} from "./tryPage.ts";
import { TryPageToolkit } from "./tryPageTool.ts";

export type TryPageServices =
  | ThreadManagementService.ThreadManagementService
  | PreviewAutomationBroker.PreviewAutomationBroker
  | ServerConfig.ServerConfig
  | FileSystem.FileSystem
  | Path.Path
  | SecureRandom.SecureRandom;

const STEP_TIMEOUT_MS = 5_000;
/** A page that answers a click with a fade or a request looks unfinished right away. */
const SETTLE = "400 millis";

const look = Effect.fn("tryPage.look")(function* (tabId: PreviewTabId, screen: Screen) {
  yield* Effect.sleep(SETTLE);
  const snapshot = yield* invokeTargeted<PreviewAutomationSnapshot>("snapshot", {
    tabId,
    fullScreenshot: true,
    maxWidth: SCREENS[screen].seenAt,
  });
  const takenAt = yield* Clock.currentTimeMillis;
  const { data } = snapshot.fullScreenshot ?? snapshot.screenshot;
  const saved = yield* saveScreenshot(snapshot.url, new Uint8Array(Buffer.from(data, "base64")));
  SavedPictures.remember(saved, takenAt, snapshot);
  return { snapshot, picture: (yield* Path.Path).basename(saved) };
});

/** Does one step; the reason it failed is an answer about the page, not a failed call. */
const act = Effect.fn("tryPage.act")(function* (tabId: PreviewTabId, step: TryStep) {
  const planned = operationOf(step);
  if (typeof planned === "string") {
    return yield* new OrchestratorMcpFailure({ code: "invalid_request", message: planned });
  }
  return yield* invokeTargeted<object>(
    planned.operation,
    {
      tabId,
      ...planned.input,
      ...(planned.operation === "press" ? {} : { timeoutMs: STEP_TIMEOUT_MS }),
    },
    STEP_TIMEOUT_MS + 2_000,
  ).pipe(
    Effect.as(undefined),
    Effect.catch((error) => Effect.succeed(error.message.slice(0, 500))),
  );
});

const pass = Effect.fn("tryPage.pass")(function* (
  tabId: PreviewTabId,
  screen: Screen,
  url: string,
  steps: ReadonlyArray<TryStep>,
) {
  const { width, height } = SCREENS[screen];
  yield* invokeTargeted("resize", { tabId, mode: "freeform", width, height });
  yield* invokeTargeted<PreviewAutomationStatus>("navigate", { tabId, url });
  const looks: Array<Effect.Success<ReturnType<typeof look>>> = [];
  let stoppedAt: string | undefined;
  const decisive = decisiveStep(steps);
  for (const [index, step] of steps.entries()) {
    if (index > 0 && index === decisive) looks.push(yield* look(tabId, screen));
    const problem = yield* act(tabId, step);
    if (problem !== undefined) {
      stoppedAt = `Step ${index + 1} (${step.do} ${step.on ?? step.text ?? ""}): ${problem}`;
      break;
    }
  }
  const end = yield* look(tabId, screen);
  return {
    looks: [...looks, end].map(({ snapshot }) => snapshot.screenshot),
    result: {
      screen,
      ...(stoppedAt === undefined ? {} : { stoppedAt }),
      ...noticed([...looks, end].map(({ snapshot }) => snapshot)),
      ...(looks[0] === undefined ? {} : { pictureBefore: looks[0].picture }),
      picture: end.picture,
    },
  };
});

export const layer = McpToolAccess.toLayer(TryPageToolkit, {
  try_page: McpToolAccess.actsAsCaller(({ url, steps }) =>
    Effect.gen(function* () {
      const opened = yield* invokeTargeted<PreviewAutomationStatus>("open", {
        open: false,
        show: false,
        reuseExistingTab: false,
      });
      const { tabId } = opened;
      if (tabId === null) {
        return yield* new OrchestratorMcpFailure({
          code: "invalid_request",
          message: "Elbo's browser did not open a tab.",
        });
      }
      return yield* Effect.gen(function* () {
        const computer = yield* pass(tabId, "computer", url, steps);
        const phone = yield* pass(tabId, "phone", url, steps);
        const [screenshot, ...more] = [...computer.looks, ...phone.looks.slice(-1)];
        return {
          passes: [computer.result, phone.result],
          pictures: `Shown in order: ${computer.looks.length > 1 ? "computer before the last click, " : ""}computer at the end, phone at the end.`,
          screenshot: screenshot!,
          morePictures: more.map(({ data }) => data),
        };
      }).pipe(Effect.ensuring(Effect.ignore(invokeTargeted("close", { tabId }))));
    }),
  ),
});
