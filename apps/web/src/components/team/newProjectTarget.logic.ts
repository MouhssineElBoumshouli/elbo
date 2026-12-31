// team-layer: where "New project" puts the folder (team/PLANNING_FEATURE_PLAN.md slice 5). Typing a
// full path ("~/code/shop") chooses the folder on every client; a picked folder does it on desktop.
import { parseWslUncPath } from "~/wslPaths";

export interface NewProjectTarget {
  readonly name: string;
  readonly parentFolder: string | null;
}

const FULL_PATH = /^(?:~|[A-Za-z]:|\.{1,2})?[\\/]/;

/**
 * "~/code/shop" → shop in ~/code; "shop" → shop in the picked folder, or the server's default.
 * A slash inside a name ("Biology 12/2026") is part of the name.
 */
export function newProjectTarget(query: string, picked: string | null): NewProjectTarget {
  const text = query.trim();
  const cut = Math.max(text.lastIndexOf("/"), text.lastIndexOf("\\"));
  if (cut < 0 || !FULL_PATH.test(text)) return { name: text, parentFolder: picked };
  return { name: text.slice(cut + 1).trim(), parentFolder: text.slice(0, cut) || "/" };
}

/** A web, SSH or folder address Git can copy from; a plain word is none of these. */
export const isRepositoryAddress = (address: string) => /[\\/:]/.test(address);

/** A folder from the desktop picker, as the server sees it: WSL folders become Linux paths. */
export const pickedProjectsFolder = (picked: string) =>
  parseWslUncPath(picked)?.linuxPath ?? picked;
