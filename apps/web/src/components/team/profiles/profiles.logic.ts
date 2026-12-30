// team-layer: sidebar profiles: whose chat is whose, and the folders each profile lists. Pure: the
// saved state goes in, the new state or the list to draw comes out.
import type { SidebarProfile, SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";

export interface ProfileThread {
  readonly environmentId: string;
  readonly id: string;
  readonly projectId: string;
}

/** A sidebar project group, as far as profiles read it. */
export interface ProfileProjectGroup {
  readonly projectKey: string;
  readonly displayName: string;
  readonly isScratch?: boolean | undefined;
  readonly memberProjects: ReadonlyArray<unknown>;
  readonly memberProjectRefs: ReadonlyArray<{
    readonly environmentId: string;
    readonly projectId: string;
  }>;
}

const GROUP_KEY = "chat-group:";
const LOOSE_KEY = "chat-loose:";
/** Where chats without a profile are listed when everything is shown. */
const NOWHERE = "none";

export const threadKeyOf = (thread: ProfileThread) => `${thread.environmentId}:${thread.id}`;
const projectKeyOf = (ref: { readonly environmentId: string; readonly projectId: string }) =>
  `${ref.environmentId}:${ref.projectId}`;

export const hasProfiles = (state: SidebarProfiles) => state.profiles.length > 0;

export const profileById = (state: SidebarProfiles, id: string | null): SidebarProfile | null =>
  state.profiles.find((profile) => profile.id === id) ?? null;

/** The profile on screen; a deleted one reads as everything. */
export const currentProfile = (state: SidebarProfiles) => profileById(state, state.current);

/** A project's profile covers all its chats; a chat without a project folder has its own. */
export function profileIdOf(state: SidebarProfiles, thread: ProfileThread): string | null {
  const id =
    state.projects[projectKeyOf(thread)] ?? state.chats[threadKeyOf(thread)]?.profileId ?? null;
  return profileById(state, id)?.id ?? null;
}

export function inCurrentProfile(state: SidebarProfiles, thread: ProfileThread): boolean {
  const current = currentProfile(state);
  return current === null || profileIdOf(state, thread) === current.id;
}

/** An unsent draft is filed nowhere until it is sent, so one without a profile shows in all of them. */
export function draftInCurrentProfile(
  state: SidebarProfiles,
  draft: { readonly environmentId: string; readonly projectId: string },
): boolean {
  const current = currentProfile(state);
  const own = profileById(state, state.projects[projectKeyOf(draft)] ?? null);
  return current === null || own === null || own.id === current.id;
}

/** The chat group a folder key stands for, or null for a project with a folder. */
export const groupIdOfFolder = (folderKey: string) =>
  folderKey.startsWith(GROUP_KEY) ? folderKey.slice(GROUP_KEY.length) : null;

/** The profile whose loose chats a folder key stands for. */
const looseProfileOfFolder = (folderKey: string) =>
  folderKey.startsWith(LOOSE_KEY) ? folderKey.slice(LOOSE_KEY.length) : null;

export const isChatFolder = (folderKey: string) =>
  folderKey.startsWith(GROUP_KEY) || folderKey.startsWith(LOOSE_KEY);

export const groupProfileId = (state: SidebarProfiles, group: ProfileProjectGroup) =>
  group.memberProjectRefs
    .map((ref) => profileById(state, state.projects[projectKeyOf(ref)] ?? null)?.id)
    .find((id) => id !== undefined) ?? null;

export interface ProfileFolder<G, T> {
  readonly group: G;
  readonly threads: T[];
  /** Set on the first folder of each profile when everything is shown. */
  readonly heading: string | null;
}

/**
 * The folders to draw: projects with a folder, then the person's own chat groups, then the rest.
 * Empty projects stay, so a new chat can start there; empty lists of loose chats do not.
 */
export function profileFolders<G extends ProfileProjectGroup, T extends ProfileThread>(input: {
  readonly state: SidebarProfiles;
  readonly groups: ReadonlyArray<G>;
  readonly threads: ReadonlyArray<T>;
}): Array<ProfileFolder<G, T>> {
  const { state, groups, threads } = input;
  const current = currentProfile(state);
  const scratch = groups.find((group) => group.isScratch) ?? null;
  const projects = groups.filter((group) => !group.isScratch);
  const projectFolderOf = new Map(
    projects.flatMap((group) =>
      group.memberProjectRefs.map((ref) => [projectKeyOf(ref), group.projectKey] as const),
    ),
  );
  const chatGroupIds = new Set(state.groups.map((group) => group.id));
  const threadsByFolder = new Map<string, T[]>();
  for (const thread of threads) {
    const groupId = state.chats[threadKeyOf(thread)]?.groupId ?? null;
    const key =
      projectFolderOf.get(projectKeyOf(thread)) ??
      (groupId !== null && chatGroupIds.has(groupId)
        ? `${GROUP_KEY}${groupId}`
        : `${LOOSE_KEY}${profileIdOf(state, thread) ?? NOWHERE}`);
    const list = threadsByFolder.get(key);
    if (list) list.push(thread);
    else threadsByFolder.set(key, [thread]);
  }
  // A chat folder is drawn as the "No project" group with its own name; without that group there
  // are no such chats. No members: their saved open state would open and close every one at once.
  const chatFolder = (projectKey: string, displayName: string): G[] =>
    scratch === null ? [] : [{ ...scratch, projectKey, displayName, memberProjects: [] }];

  return (current === null ? [...state.profiles, null] : [current]).flatMap((profile) => {
    const id = profile?.id ?? null;
    const own = state.groups.filter((group) => group.profileId === id);
    const listed = [
      ...projects.filter((group) => groupProfileId(state, group) === id),
      ...own.flatMap((group) => chatFolder(`${GROUP_KEY}${group.id}`, group.name)),
    ];
    const loose = chatFolder(
      `${LOOSE_KEY}${id ?? NOWHERE}`,
      listed.length === 0 ? "Chats" : "Other chats",
    );
    return [...listed, ...loose]
      .map((group) => ({ group, threads: threadsByFolder.get(group.projectKey) ?? [] }))
      .filter(
        (folder) =>
          folder.threads.length > 0 || looseProfileOfFolder(folder.group.projectKey) === null,
      )
      .map((folder, index) => ({
        ...folder,
        heading: current === null && index === 0 ? (profile?.name ?? "Not in a profile") : null,
      }));
  });
}

export const profileNameTaken = (
  state: Pick<SidebarProfiles, "profiles">,
  profile: { readonly id: string | null; readonly name: string },
) =>
  state.profiles.some(
    (other) =>
      other.id !== profile.id &&
      other.name.trim().toLowerCase() === profile.name.trim().toLowerCase(),
  );

/** How many chats wait for the person in each profile; null counts chats outside any. */
export function waitingByProfile<T extends ProfileThread>(
  state: SidebarProfiles,
  waiting: ReadonlyArray<T>,
): ReadonlyMap<string | null, number> {
  const counts = new Map<string | null, number>();
  for (const thread of waiting) {
    const id = profileIdOf(state, thread);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** A chat made this recently was started now, not loaded late. */
const FRESH_MS = 10 * 60_000;
/** An older project may hold archived chats, which the list does not have. */
const NEW_PROJECT_MS = 24 * 60 * 60_000;

export interface ProfileNewThread extends ProfileThread {
  readonly createdAt: string;
  readonly isScratch: boolean;
  readonly projectCreatedAt?: string | undefined;
}

/** The place a folder of chats stands for; null for a project folder or one that is gone. */
function placeOfFolder(state: SidebarProfiles, folderKey: string) {
  const group = state.groups.find((entry) => entry.id === groupIdOfFolder(folderKey));
  if (group !== undefined) return { profileId: group.profileId, groupId: group.id };
  const profile = profileById(state, looseProfileOfFolder(folderKey));
  return profile === null ? null : { profileId: profile.id, groupId: null };
}

/**
 * Files chats that just appeared: where they were started from, or else the profile on screen. An
 * empty draft keeps the folder it was opened from, which is out of date in another profile. A
 * project that already had chats stays where it is, or one new chat would move them all.
 */
export function fileNewChats(
  state: SidebarProfiles,
  appeared: ReadonlyArray<ProfileNewThread>,
  nowMs: number,
  startedFrom: (thread: ProfileNewThread) => string | null,
  earlier: ReadonlyArray<ProfileThread> = [],
): SidebarProfiles {
  const usedProjects = new Set(earlier.map(projectKeyOf));
  const current = currentProfile(state)?.id ?? null;
  return appeared.reduce((next, thread) => {
    if (nowMs - Date.parse(thread.createdAt) > FRESH_MS) return next;
    const started = placeOfFolder(next, startedFrom(thread) ?? "");
    const place =
      started !== null && (current === null || started.profileId === current)
        ? started
        : current === null
          ? null
          : { profileId: current, groupId: null };
    if (place === null || profileIdOf(next, thread) !== null) return next;
    const projectIsNew =
      !usedProjects.has(projectKeyOf(thread)) &&
      nowMs - Date.parse(thread.projectCreatedAt ?? thread.createdAt) <= NEW_PROJECT_MS;
    if (!thread.isScratch && !projectIsNew) return next;
    return thread.isScratch
      ? moveChat(next, threadKeyOf(thread), place.profileId, place.groupId)
      : moveProject(next, [thread], place.profileId);
  }, state);
}

/** The profile to show once a chat opens: its own. "Everything" already lists it. */
export function followChat(state: SidebarProfiles, thread: ProfileThread): SidebarProfiles {
  if (currentProfile(state) === null) return state;
  const own = profileIdOf(state, thread);
  return own === state.current ? state : { ...state, current: own };
}

export const showProfile = (state: SidebarProfiles, current: string | null): SidebarProfiles => ({
  ...state,
  current,
});

/** Adds the profile, or changes the one with its id. */
export function saveProfile(state: SidebarProfiles, profile: SidebarProfile): SidebarProfiles {
  const known = profileById(state, profile.id) !== null;
  return known
    ? {
        ...state,
        profiles: state.profiles.map((entry) => (entry.id === profile.id ? profile : entry)),
      }
    : { ...state, profiles: [...state.profiles, profile], current: profile.id };
}

/** Deletes the profile only: its chats and projects stay, outside any profile. */
export const deleteProfile = (state: SidebarProfiles, id: string): SidebarProfiles => ({
  ...state,
  profiles: state.profiles.filter((profile) => profile.id !== id),
  groups: state.groups.filter((group) => group.profileId !== id),
  projects: Object.fromEntries(
    Object.entries(state.projects).filter(([, profileId]) => profileId !== id),
  ),
  chats: Object.fromEntries(
    Object.entries(state.chats).filter(([, place]) => place.profileId !== id),
  ),
  current: state.current === id ? null : state.current,
});

export function shiftProfile(state: SidebarProfiles, id: string, by: -1 | 1): SidebarProfiles {
  const from = state.profiles.findIndex((profile) => profile.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= state.profiles.length) return state;
  const profiles = [...state.profiles];
  profiles.splice(to, 0, ...profiles.splice(from, 1));
  return { ...state, profiles };
}

export const moveChat = (
  state: SidebarProfiles,
  threadKey: string,
  profileId: string,
  groupId: string | null,
): SidebarProfiles => ({
  ...state,
  chats: { ...state.chats, [threadKey]: { profileId, groupId } },
});

export const moveProject = (
  state: SidebarProfiles,
  refs: ReadonlyArray<{ readonly environmentId: string; readonly projectId: string }>,
  /** Null: outside any profile. */
  profileId: string | null,
): SidebarProfiles => {
  const keys = new Set(refs.map(projectKeyOf));
  const others = Object.entries(state.projects).filter(([key]) => !keys.has(key));
  const moved = profileId === null ? [] : [...keys].map((key) => [key, profileId] as const);
  return { ...state, projects: Object.fromEntries([...others, ...moved]) };
};

/** Adds the chat group, renames it, or moves it with its chats to another profile. */
export function saveGroup(
  state: SidebarProfiles,
  group: SidebarProfiles["groups"][number],
): SidebarProfiles {
  const known = state.groups.some((entry) => entry.id === group.id);
  return {
    ...state,
    groups: known
      ? state.groups.map((entry) => (entry.id === group.id ? group : entry))
      : [...state.groups, group],
    chats: Object.fromEntries(
      Object.entries(state.chats).map(([key, place]) => [
        key,
        place.groupId === group.id ? { ...place, profileId: group.profileId } : place,
      ]),
    ),
  };
}

/** Deletes the group only: its chats stay in the profile, under "Other chats". */
export const deleteGroup = (state: SidebarProfiles, id: string): SidebarProfiles => ({
  ...state,
  groups: state.groups.filter((group) => group.id !== id),
  chats: Object.fromEntries(
    Object.entries(state.chats).map(([key, place]) => [
      key,
      place.groupId === id ? { ...place, groupId: null } : place,
    ]),
  ),
});
