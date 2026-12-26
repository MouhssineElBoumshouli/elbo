/**
 * team-layer: the pure rules of portable SKILL.md skills. Reading and writing
 * files lives in `PortableSkills.ts`; everything here is data in, data out.
 */
// oxlint-disable-next-line effecttsgo/node-builtin-import -- Effect's Digest is effectful; the hash stays a pure function.
import * as NodeCrypto from "node:crypto";

import {
  PORTABLE_SKILL_NAME_PATTERN,
  type PortableSkillScope,
} from "@t3tools/contracts/portableSkills";
import type { ServerProvider, ServerProviderSkill } from "@t3tools/contracts/server";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

export const PORTABLE_SKILL_LIMITS = {
  /** A larger SKILL.md is skipped: skills are instructions, not data dumps. */
  fileBytes: 64 * 1024,
  /** Across both roots, so a repo full of skills cannot slow every provider scan. */
  totalBytes: 1024 * 1024,
  skillsPerRoot: 200,
} as const;

export const TEAM_SKILLS_SEGMENTS = [".team", "skills"] as const;
export const PERSONAL_SKILLS_SEGMENTS = [".elbo", "skills"] as const;
export const SKILL_FILE_NAME = "SKILL.md";

const FRONTMATTER_PATTERN = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export interface ParsedPortableSkill {
  readonly name?: string;
  readonly description?: string;
  readonly locked: boolean;
  readonly owners: ReadonlyArray<string>;
  readonly body: string;
}

export function isSafeSkillName(name: string): boolean {
  return PORTABLE_SKILL_NAME_PATTERN.test(name);
}

export function hashSkillContents(contents: string): string {
  return NodeCrypto.createHash("sha256").update(contents).digest("hex");
}

function readRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function trimmedString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export function parsePortableSkill(contents: string): ParsedPortableSkill {
  const match = FRONTMATTER_PATTERN.exec(contents);
  if (!match)
    return { locked: /^\uFEFF?---[ \t]*(?:\r?\n|$)/.test(contents), owners: [], body: contents };
  const body = contents.slice(match[0].length);
  let record: Record<string, unknown> | undefined;
  try {
    record = readRecord(parseYaml(match[1] ?? ""));
  } catch {
    record = undefined;
  }
  if (!record) return { locked: true, owners: [], body };
  const elbo = readRecord(record.elbo);
  const owners = Array.isArray(record.owners)
    ? record.owners.flatMap((owner) => trimmedString(owner) ?? [])
    : [];
  const name = trimmedString(record.name);
  const description = trimmedString(record.description);
  return {
    ...(name ? { name } : {}),
    ...(description ? { description } : {}),
    locked: record.locked === true || elbo?.locked === true || record["elbo.locked"] === true,
    owners,
    body,
  };
}

export function renderPortableSkill(input: {
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly locked: boolean;
}): string {
  const frontmatter = stringifyYaml({
    name: input.name,
    description: input.description.trim(),
    ...(input.locked ? { locked: true } : {}),
  }).trimEnd();
  const body = input.body.trim();
  return `---\n${frontmatter}\n---\n\n${body}\n`;
}

/** The directory names the skill; a frontmatter name that differs becomes its label. */
export function portableSkillFromFile(input: {
  readonly origin: PortableSkillScope;
  readonly directoryName: string;
  readonly path: string;
  readonly contents: string;
  readonly parsed?: ParsedPortableSkill;
}): ServerProviderSkill | null {
  if (!isSafeSkillName(input.directoryName)) return null;
  const parsed = input.parsed ?? parsePortableSkill(input.contents);
  return {
    name: input.directoryName,
    path: input.path,
    enabled: true,
    scope: input.origin,
    origin: input.origin,
    locked: parsed.locked,
    contentHash: hashSkillContents(input.contents),
    ...(parsed.description ? { description: parsed.description } : {}),
    ...(parsed.name && parsed.name !== input.directoryName ? { displayName: parsed.name } : {}),
  };
}

/**
 * The provider's own skill always keeps its name. A portable skill that would
 * collide is listed as `team:<name>` or `personal:<name>`, so nothing is hidden.
 * Pass team skills before personal ones: the team copy wins the plain name.
 */
export function mergePortableSkills(
  providerSkills: ReadonlyArray<ServerProviderSkill>,
  portableSkills: ReadonlyArray<ServerProviderSkill>,
): ReadonlyArray<ServerProviderSkill> {
  if (portableSkills.length === 0) return providerSkills;
  const taken = new Set(providerSkills.map((skill) => skill.name.toLowerCase()));
  const merged = [...providerSkills];
  for (const skill of portableSkills) {
    const name = taken.has(skill.name.toLowerCase())
      ? `${skill.origin ?? "team"}:${skill.name}`
      : skill.name;
    if (taken.has(name.toLowerCase())) continue;
    taken.add(name.toLowerCase());
    merged.push(
      name === skill.name
        ? skill
        : { ...skill, name, displayName: skill.displayName ?? skill.name },
    );
  }
  return merged;
}

/** Every enabled provider's skills once, by name, then the portable ones merged in. */
export function skillLibrary(
  providers: ReadonlyArray<ServerProvider>,
  cwd: string | null,
  portableSkills: ReadonlyArray<ServerProviderSkill>,
): ReadonlyArray<ServerProviderSkill> {
  const byName = new Map<string, ServerProviderSkill>();
  for (const provider of providers) {
    if (!provider.enabled) continue;
    const skills =
      (cwd === null
        ? undefined
        : provider.workspaceSnapshots?.find((snapshot) => snapshot.cwd === cwd)?.skills) ??
      provider.skills;
    for (const skill of skills) {
      if (skill.origin !== undefined && skill.origin !== "provider") continue;
      if (!byName.has(skill.name.toLowerCase()))
        byName.set(skill.name.toLowerCase(), { ...skill, origin: "provider" });
    }
  }
  return mergePortableSkills([...byName.values()], portableSkills);
}

/** Why a save must not replace what is on disk, or null when it may. */
export function saveRefusal(
  existing: string | null,
  input: { readonly overwrite?: boolean | undefined; readonly expectedHash?: string | undefined },
): string | null {
  if (existing === null) {
    return input.expectedHash === undefined
      ? null
      : "This skill was deleted since you opened it. Save it again as a new skill.";
  }
  if (parsePortableSkill(existing).locked) {
    return "This skill is locked. Remove `locked: true` from its SKILL.md to change it.";
  }
  if (input.expectedHash !== undefined) {
    return input.expectedHash === hashSkillContents(existing)
      ? null
      : "This skill changed since you opened it. Reopen it and try again.";
  }
  return input.overwrite === true ? null : "A skill with this name already exists.";
}

/** A save input checked for shape: the reason it is refused, or null. */
export function saveInputRefusal(input: {
  readonly name: string;
  readonly description: string;
  readonly body: string;
}): string | null {
  if (!isSafeSkillName(input.name)) {
    return "Use 1 to 64 lowercase letters, digits or dashes, starting with a letter or digit. Include at least one letter.";
  }
  if (input.description.trim() === "") return "Add a short description.";
  if (input.body.trim() === "") return "Add the instructions.";
  const size = new TextEncoder().encode(renderPortableSkill({ ...input, locked: false })).length;
  return size > PORTABLE_SKILL_LIMITS.fileBytes ? "These instructions are too long." : null;
}
