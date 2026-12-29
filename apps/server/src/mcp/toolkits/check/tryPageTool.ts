/** team-layer: `try_page`, one call that uses a page at both screen sizes; click by click costs ten. */
import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import { PreviewAutomationError } from "@t3tools/contracts/previewAutomation";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";

import * as ServerConfig from "../../../config.ts";
import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import * as PreviewAutomationBroker from "../../PreviewAutomationBroker.ts";
import { PreviewScreenshotSaveError } from "../../browserPictures.ts";
import * as SecureRandom from "effect/crypto/SecureRandom";
import { TRY_ACTIONS } from "./tryPage.ts";

const Step = Schema.Struct({
  do: Schema.Literals(TRY_ACTIONS),
  on: Schema.optional(
    Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(300)).annotate({
      description:
        "CSS or Playwright selector, such as '#order' or 'text=Pay'. The first match is used.",
    }),
  ),
  text: Schema.optional(
    Schema.String.check(Schema.isMaxLength(2000)).annotate({
      description: "What to type or select, the key to press, or the text to wait for.",
    }),
  ),
});

const Picture = Schema.String.annotate({ description: "Name to pass to check_report." });

const Pass = Schema.Struct({
  screen: Schema.String,
  stoppedAt: Schema.optional(Schema.String),
  faults: Schema.Array(Schema.String),
  errors: Schema.Array(Schema.String),
  textOnlyBefore: Schema.Array(Schema.String),
  textAfter: Schema.Array(Schema.String),
  pictureBefore: Schema.optional(Picture),
  picture: Picture,
});

export const TryPageTool = Tool.make("try_page", {
  description:
    "Use a page you changed like its customer would, at computer and phone size, in one call. Opens `url` afresh in Elbo's browser, does `steps` in order, and returns pictures from right before and after the last click, plus what Elbo saw wrong itself (`faults`, `errors`). Give every step from arriving to seeing that it worked, with something added or filled in so there is a result to judge. Start the project's server first; a plain HTML file needs one too. Fix everything one call shows before you call it again.",
  parameters: Schema.Struct({
    url: Schema.String.check(Schema.isPattern(/^https?:\/\//), Schema.isMaxLength(2048)),
    steps: Schema.Array(Step).check(Schema.isMaxLength(20)),
  }),
  success: Schema.Struct({
    passes: Schema.Array(Pass),
    pictures: Schema.String,
    screenshot: Schema.Struct({
      mimeType: Schema.Literal("image/png"),
      data: Schema.String,
      width: Schema.Int,
      height: Schema.Int,
    }),
    morePictures: Schema.Array(Schema.String),
  }),
  failure: Schema.Union([
    PreviewAutomationError,
    PreviewScreenshotSaveError,
    OrchestratorMcpFailure,
  ]),
  dependencies: [
    McpInvocationContext.McpInvocationContext,
    ThreadManagementService.ThreadManagementService,
    PreviewAutomationBroker.PreviewAutomationBroker,
    ServerConfig.ServerConfig,
    FileSystem.FileSystem,
    Path.Path,
    SecureRandom.SecureRandom,
  ],
})
  .annotate(Tool.Title, "Try the page")
  .annotate(Tool.Meta, { "anthropic/alwaysLoad": true })
  .annotate(Tool.Readonly, false)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, true)
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenWhileCheckWorkOff);

export const TryPageToolkit = Toolkit.make(TryPageTool);
