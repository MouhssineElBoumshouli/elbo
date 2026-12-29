/** team-layer: `check_report`, the card that says what the agent tried and what it saw. */
import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import {
  CHECK_REPORT_LIMITS,
  CHECK_REPORT_TOOL_NAME,
  CHECK_RESULTS,
} from "@t3tools/shared/checkReport";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";

import * as ServerConfig from "../../../config.ts";
import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import * as GitVcsDriver from "../../../vcs/GitVcsDriver.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";

const text = (max: number) => Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(max));

const CheckItemInput = Schema.Struct({
  what: text(CHECK_REPORT_LIMITS.what).annotate({
    description: "What a person would try, in everyday words, such as 'Placing an order'.",
  }),
  result: Schema.Literals(CHECK_RESULTS),
  note: Schema.optional(
    text(CHECK_REPORT_LIMITS.note).annotate({
      description: "One short plain sentence: what you saw, or why you could not try it.",
    }),
  ),
  picture: Schema.optional(
    text(CHECK_REPORT_LIMITS.picture).annotate({
      description:
        "File name of a picture from try_page, or the screenshotPath of preview_snapshot with save=true. Required for 'works'. Without one, 'broken' is shown as 'Maybe broken'.",
    }),
  ),
});

const CheckReportTool = Tool.make(CHECK_REPORT_TOOL_NAME, {
  description:
    "Show the person a card of what you tried in the browser after changing a web page, with pictures. Every fault you know of and left alone gets its own 'broken' line, also one you only saw in the code. Call it once, last, before your reply. Don't repeat the card in your reply.",
  parameters: Schema.Struct({
    items: Schema.Array(CheckItemInput).check(
      Schema.isMinLength(1),
      Schema.isMaxLength(CHECK_REPORT_LIMITS.items - 1),
    ),
    phone: CheckItemInput.annotate({
      description:
        "The same thing done at phone size (390 by 664), with its own picture. 'not_checked' with the reason only when it is not meant for phones.",
    }),
  }),
  success: Schema.Struct({
    checkReport: Schema.Struct({ items: Schema.Array(CheckItemInput) }),
    message: Schema.String,
  }),
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [
    McpInvocationContext.McpInvocationContext,
    ThreadManagementService.ThreadManagementService,
    ServerConfig.ServerConfig,
    FileSystem.FileSystem,
    Path.Path,
    ProjectService.ProjectService,
    GitVcsDriver.GitVcsDriver,
  ],
})
  .annotate(Tool.Title, "Show what was checked")
  // Behind ToolSearch, small models finish without ever finding it.
  .annotate(Tool.Meta, { "anthropic/alwaysLoad": true })
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, false)
  .annotate(Tool.OpenWorld, false)
  .annotate(McpSchema.EnabledWhen, McpInvocationContext.hiddenWhileCheckWorkOff);

export const CheckToolkit = Toolkit.make(CheckReportTool);
