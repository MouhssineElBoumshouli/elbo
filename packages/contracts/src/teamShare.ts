// team-layer: "Share": a chat's finished work into the shared project, with a quick look when
// someone else shared meanwhile, and undo.
import * as Schema from "effect/Schema";

import { ThreadId } from "./baseSchemas.ts";

/** Where a chat stands with its share. */
export const TeamShareStageInput = Schema.Struct({ threadId: ThreadId });
export type TeamShareStageInput = typeof TeamShareStageInput.Type;

export const TeamShareInput = Schema.Union([
  Schema.TaggedStruct("share", { threadId: ThreadId }),
  /** The combined version looks right: put it in the project. */
  Schema.TaggedStruct("confirm", {
    threadId: ThreadId,
    /** The person saw that what others changed in `lost` files is gone, and wants it so. */
    withoutLost: Schema.optionalKey(Schema.Boolean),
  }),
  /** Back to this chat's own version, before it was fitted together. */
  Schema.TaggedStruct("stop", { threadId: ThreadId }),
  /** Take the last share out of the project again. */
  Schema.TaggedStruct("undo", { threadId: ThreadId }),
]);
export type TeamShareInput = typeof TeamShareInput.Type;

export const TeamShareView = Schema.Union([
  /** Nothing to share, or a chat that cannot share (no team, no copy of its own). */
  Schema.TaggedStruct("Nothing", {}),
  Schema.TaggedStruct("Unshared", { files: Schema.Number }),
  /** The AI fits this chat's change together with what others shared. */
  Schema.TaggedStruct("Fitting", {
    others: Schema.Array(Schema.String),
    /** The AI asked for a permission or an answer, and does nothing until it gets one. */
    waitsForYou: Schema.optionalKey(Schema.Boolean),
  }),
  /** The combined version waits for the person. No `others`: another chat of their own. */
  Schema.TaggedStruct("QuickLook", {
    others: Schema.Array(Schema.String),
    /** False when the AI was cut off before it was done. */
    finished: Schema.Boolean,
    /** Files both changed where only this chat's version is left. */
    replaced: Schema.optional(Schema.Array(Schema.String)),
    /** Files where everything others changed is gone. */
    lost: Schema.optionalKey(Schema.Array(Schema.String)),
    /** Lines others wrote that the combined version has no more, first ones only. */
    dropped: Schema.optionalKey(
      Schema.Array(Schema.Struct({ file: Schema.String, line: Schema.String })),
    ),
  }),
  Schema.TaggedStruct("Shared", {}),
]);
export type TeamShareView = typeof TeamShareView.Type;

export class TeamShareError extends Schema.TaggedError<TeamShareError>()("TeamShareError", {
  detail: Schema.String,
}) {
  override get message(): string {
    return this.detail;
  }
}
