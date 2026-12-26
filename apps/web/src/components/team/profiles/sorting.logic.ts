// team-layer: sorting many chats into profiles at once: the draft the person checks, and what
// "Use this sorting" saves. Nothing moves before that.
import type {
  SidebarProfile,
  SidebarProfiles,
  TeamSortChatsResult,
} from "@t3tools/contracts/sidebarProfiles";

import { moveChat, moveProject, saveGroup } from "./profiles.logic";

export interface SortItem {
  /** The thread key, or the project group's key. */
  readonly key: string;
  readonly title: string;
  /** Set for a project with a folder: it moves with all its chats. */
  readonly projectRefs: ReadonlyArray<{
    readonly environmentId: string;
    readonly projectId: string;
  }> | null;
}

export interface SortPlace {
  readonly profileId: string | null;
  /** The project's name inside the profile; null puts the chat under "Other chats". */
  readonly group: string | null;
}

export type SortPlaces = ReadonlyMap<string, SortPlace>;

const NOT_SORTED: SortPlace = { profileId: null, group: null };
export const placeOf = (places: SortPlaces, key: string) => places.get(key) ?? NOT_SORTED;

/** The AI's answer by profile id. A project with a folder is its own project already. */
export function placesFromSuggestion(
  result: TeamSortChatsResult,
  profiles: ReadonlyArray<SidebarProfile>,
  items: ReadonlyArray<SortItem>,
): SortPlaces {
  const folders = new Set(items.filter((item) => item.projectRefs !== null).map(({ key }) => key));
  return new Map(
    result.places.flatMap((place) => {
      const profile = profiles.find((entry) => entry.name === place.profile);
      if (profile === undefined) return [];
      const group = folders.has(place.key) ? null : place.group;
      return [[place.key, { profileId: profile.id, group }] as const];
    }),
  );
}

/** The draft as the review shows it: each profile's projects with their items, the rest last. */
export function reviewSections(
  profiles: ReadonlyArray<SidebarProfile>,
  items: ReadonlyArray<SortItem>,
  places: SortPlaces,
) {
  return [...profiles, null].flatMap((profile) => {
    const own = items.filter(
      (item) => placeOf(places, item.key).profileId === (profile?.id ?? null),
    );
    if (own.length === 0) return [];
    const names = [...new Set(own.flatMap((item) => placeOf(places, item.key).group ?? []))];
    const groups: Array<{ readonly name: string | null; readonly items: SortItem[] }> = [
      ...names.map((name) => ({
        name,
        items: own.filter((item) => placeOf(places, item.key).group === name),
      })),
      { name: null, items: own.filter((item) => placeOf(places, item.key).group === null) },
    ].filter((group) => group.items.length > 0);
    return [{ profile, count: own.length, groups }];
  });
}

/** Saves the draft: new profiles and projects are made, and every placed item moves. */
export function applySorting(
  state: SidebarProfiles,
  profiles: ReadonlyArray<SidebarProfile>,
  items: ReadonlyArray<SortItem>,
  places: SortPlaces,
  newId: () => string,
): SidebarProfiles {
  const known = new Set(state.profiles.map((profile) => profile.id));
  const added = profiles.filter((profile) => !known.has(profile.id));
  let next: SidebarProfiles = { ...state, profiles: [...state.profiles, ...added] };
  for (const item of items) {
    const { profileId, group: name } = placeOf(places, item.key);
    if (profileId === null) continue;
    if (item.projectRefs !== null) {
      next = moveProject(next, item.projectRefs, profileId);
      continue;
    }
    if (name === null) {
      next = moveChat(next, item.key, profileId, null);
      continue;
    }
    const same = (group: SidebarProfiles["groups"][number]) =>
      group.profileId === profileId && group.name.toLowerCase() === name.toLowerCase();
    const group = next.groups.find(same) ?? { id: newId(), name, profileId };
    next = moveChat(saveGroup(next, group), item.key, profileId, group.id);
  }
  return { ...next, current: next.current ?? next.profiles[0]?.id ?? null };
}
