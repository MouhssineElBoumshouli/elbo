// team-layer: the team flow without a terminal (team/FINISH_LINE.md row 8). Pure: what "Make this a
// team project" will do, which repo a pasted link means, and what GitHub's answers mean in words.
import { parseTeamRemoteUrl } from "../state/TeamHost.ts";

export interface RepoRef {
  readonly owner: string;
  readonly name: string;
}

export const validLogin = (login: string) =>
  /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/u.test(login);

const validRepo = (owner: string, name: string) =>
  validLogin(owner) &&
  /^[A-Za-z0-9_.-]{1,100}$/u.test(name) &&
  !name.endsWith(".") &&
  !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(name);

/** A GitHub link, an SSH address or "owner/name"; null for anything else. */
export function parseRepoInput(text: string): RepoRef | null {
  const trimmed = text.trim().replace(/\/+$/u, "");
  const short = /^([^/\s]+)\/([^/\s]+?)(?:\.git)?$/u.exec(trimmed);
  if (short && !trimmed.includes(":") && validRepo(short[1]!, short[2]!)) {
    return { owner: short[1]!, name: short[2]! };
  }
  const withScheme = /^github\.com\//iu.test(trimmed) ? `https://${trimmed}` : trimmed;
  const parsed = parseTeamRemoteUrl(withScheme);
  return parsed === null || parsed.host !== "github.com" || !validRepo(parsed.owner, parsed.name)
    ? null
    : { owner: parsed.owner, name: parsed.name };
}

/** A repo name GitHub accepts, from the project's folder name. */
export function repoNameFor(folderName: string): string {
  const slug = folderName
    .trim()
    .replace(/[^A-Za-z0-9._-]+/gu, "-")
    .replace(/^[-.]+|[-.]+$/gu, "")
    .slice(0, 80);
  return slug === "" ? "elbo-project" : slug;
}

/** A folder name for a clone that isn't taken yet: "shop", then "shop-2"... */
export function freeFolderName(name: string, taken: ReadonlyArray<string>): string {
  const used = new Set(taken.map((entry) => entry.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let index = 2; ; index++) {
    const candidate = `${name}-${index}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

export interface MakeTeamFacts {
  readonly isRepo: boolean;
  readonly hasCommits: boolean;
  /** The origin remote, or null. */
  readonly remoteUrl: string | null;
  /** The GitHub login, or null when signed out. */
  readonly login: string | null;
  readonly folderName: string;
  /** The project is a folder inside a bigger Git folder, which would go up as a whole. */
  readonly insideBiggerRepo: boolean;
  /** Files with changes not saved in Git (only for a repo). */
  readonly unsavedFiles: number;
}

export type MakeTeamPlan =
  | { readonly _tag: "blocked"; readonly reason: string; readonly needsSignIn?: boolean }
  | {
      readonly _tag: "ready";
      /** The private repo to create, or null when the project already has a remote. */
      readonly createRepo: RepoRef | null;
      readonly steps: ReadonlyArray<string>;
    };

export const SIGN_IN_FIRST =
  "Sign in to GitHub first: open Setup and click Sign in on the GitHub CLI row.";

/** What "Make this a team project" will do here, as the confirm lists it. */
export function makeTeamPlan(facts: MakeTeamFacts): MakeTeamPlan {
  const steps: string[] = [];
  const needsRepo = facts.remoteUrl === null;
  if (needsRepo && facts.login === null) {
    return {
      _tag: "blocked",
      reason: SIGN_IN_FIRST,
      needsSignIn: true,
    };
  }
  if (facts.insideBiggerRepo && (needsRepo || !facts.hasCommits)) {
    return {
      _tag: "blocked",
      reason: `This project is inside "${facts.folderName}", and Git saves that whole folder together. Your team would get every file in "${facts.folderName}", not only this project. Move the project out of "${facts.folderName}", or ask the AI to give it its own Git, then try again.`,
    };
  }
  if (!facts.isRepo) {
    steps.push("Start Git in this folder and save every file in it as the first version.");
  } else if (!facts.hasCommits) {
    steps.push("Save every file in this folder as the first version.");
  }
  const createRepo = needsRepo
    ? { owner: facts.login!, name: repoNameFor(facts.folderName) }
    : null;
  if (createRepo !== null) {
    steps.push(
      `Create the private GitHub repo ${createRepo.owner}/${createRepo.name} and upload the project to it.`,
    );
  }
  steps.push("Add the .team/ folder, save it as its own version and upload it.");
  steps.push("Start the team's shared notes, tasks and claims on GitHub.");
  if (facts.isRepo && facts.hasCommits && facts.unsavedFiles > 0) {
    steps.push(
      `Your ${facts.unsavedFiles} unsaved ${facts.unsavedFiles === 1 ? "change stays" : "changes stay"} on this computer: only saved versions are uploaded.`,
    );
  }
  return { _tag: "ready", createRepo, steps };
}

/** Why the project is not uploaded yet, and what to ask the AI. */
export function teamSecretWords(files: ReadonlyArray<string>, saved: boolean): string {
  const names = files.slice(0, 3).join(", ");
  return saved
    ? `Not made a team yet: a saved version of this project holds ${names}, which may hold passwords or keys. Ask the AI to take it out of the project's Git history, then try again.`
    : `Not made a team yet: ${names} may hold passwords or keys, and your team would get them. Ask the AI to keep it out of Git, then try again.`;
}

/** GitHub's answer to "add a collaborator", in words. */
export function inviteAnswer(status: number, login: string): { ok: boolean; text: string } {
  switch (status) {
    case 201:
      return {
        ok: true,
        text: `Invite sent to ${login}. They accept it in Elbo under Join a team.`,
      };
    case 204:
      return { ok: true, text: `${login} can already work in this repo.` };
    case 404:
      return { ok: false, text: `There is no GitHub user called ${login}. Check the spelling.` };
    case 403:
      return { ok: false, text: "Only the repo's owner or an admin can invite people." };
    default:
      return { ok: false, text: `GitHub did not send the invite (answer ${status}). Try again.` };
  }
}
