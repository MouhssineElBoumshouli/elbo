// team-layer: the pure parts of saving a portable skill from the web client.
import {
  PORTABLE_SKILL_NAME_PATTERN,
  type PortableSkillScope,
} from "@t3tools/contracts/portableSkills";
import type { ServerProviderSkill } from "@t3tools/contracts/server";

export interface SkillDraft {
  readonly scope: PortableSkillScope;
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly locked: boolean;
}

export function isValidSkillName(name: string): boolean {
  return PORTABLE_SKILL_NAME_PATTERN.test(name);
}

/** A folder-safe name from free text, such as the first line of a response. */
export function suggestSkillName(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 48)
    .replace(/-+$/, "");
}

export interface SkillGroups {
  readonly team: ReadonlyArray<ServerProviderSkill>;
  readonly personal: ReadonlyArray<ServerProviderSkill>;
  readonly provider: ReadonlyArray<ServerProviderSkill>;
}

export function groupSkills(
  skills: ReadonlyArray<ServerProviderSkill>,
  query: string,
): SkillGroups {
  const needle = query.trim().toLowerCase();
  const matches = (skill: ServerProviderSkill) =>
    needle === "" ||
    [skill.name, skill.displayName, skill.description, skill.shortDescription].some((value) =>
      value?.toLowerCase().includes(needle),
    );
  const visible = skills.filter(matches);
  return {
    team: visible.filter((skill) => skill.origin === "team"),
    personal: visible.filter((skill) => skill.origin === "personal"),
    provider: visible.filter((skill) => skill.origin !== "team" && skill.origin !== "personal"),
  };
}
