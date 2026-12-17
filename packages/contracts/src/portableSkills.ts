/**
 * team-layer: portable SKILL.md skills. A team skill lives in the repo at
 * `.team/skills/<name>/SKILL.md` and travels with git; a personal one lives in
 * `~/.elbo/skills/<name>/SKILL.md`. Every provider's composer lists both.
 */
import * as Schema from "effect/Schema";

import { ProjectId } from "./baseSchemas.ts";
import { ServerProviderSkill } from "./server.ts";

/** A skill's folder name: also its name in the composer, so it can never be a path. */
export const PORTABLE_SKILL_NAME_PATTERN = /^(?=[a-z0-9-]*[a-z])[a-z0-9][a-z0-9-]{0,63}$/;

export const PortableSkillScope = Schema.Literals(["team", "personal"]);
export type PortableSkillScope = typeof PortableSkillScope.Type;

export const PortableSkillSaveInput = Schema.Struct({
  /** Required for a team skill: its repo is the project's workspace root. */
  projectId: Schema.optional(ProjectId),
  scope: PortableSkillScope,
  name: Schema.String,
  description: Schema.String,
  body: Schema.String,
  locked: Schema.optional(Schema.Boolean),
  overwrite: Schema.optional(Schema.Boolean),
  /** The hash the editor loaded; a save is refused if the file changed since. */
  expectedHash: Schema.optional(Schema.String),
});
export type PortableSkillSaveInput = typeof PortableSkillSaveInput.Type;

export const PortableSkillSaveResult = Schema.Struct({
  path: Schema.String,
  name: Schema.String,
  scope: PortableSkillScope,
  contentHash: Schema.String,
  locked: Schema.Boolean,
});
export type PortableSkillSaveResult = typeof PortableSkillSaveResult.Type;

export class PortableSkillError extends Schema.TaggedError<PortableSkillError>()(
  "PortableSkillError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}

export const PortableSkillListInput = Schema.Struct({
  projectId: Schema.optional(ProjectId),
});
export type PortableSkillListInput = typeof PortableSkillListInput.Type;

export const PortableSkillListResult = Schema.Struct({
  skills: Schema.Array(ServerProviderSkill),
});
export type PortableSkillListResult = typeof PortableSkillListResult.Type;
