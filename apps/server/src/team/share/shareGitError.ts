// team-layer: a Git step of "Share" that did not work, in words for the person.
import * as Schema from "effect/Schema";

export class ShareGitError extends Schema.TaggedError<ShareGitError>()("ShareGitError", {
  detail: Schema.String,
}) {}
