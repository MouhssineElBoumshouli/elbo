// team-layer: "Move to" in the sidebar's right-click menus, and the menu of a project made of chats.
import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import type { SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";

import { ensureLocalApi } from "~/localApi";

import {
  deleteGroup,
  groupIdOfFolder,
  hasProfiles,
  moveChat,
  moveProject,
  type ProfileProjectGroup,
  type ProfileThread,
  profileIdOf,
  saveGroup,
  threadKeyOf,
} from "./profiles.logic";
import { changeProfiles, useProfileDialog } from "./profileStore";

export type ProfileMenuId = `profile:${string}`;
type Item = ContextMenuItem<ProfileMenuId>;
const OUTSIDE = "profile:to:";

export const isProfileMenuId = (id: string | null): id is ProfileMenuId =>
  id?.startsWith("profile:") === true;

const moveMenu = (children: ReadonlyArray<Item>): Item[] =>
  children.length === 0 ? [] : [{ id: "profile:move", label: "Move to", icon: "folder", children }];

const profileItems = (state: SidebarProfiles, current: string | null): Item[] =>
  state.profiles.map((profile) => ({
    id: `profile:to:${profile.id}`,
    label: profile.name,
    checked: profile.id === current,
  }));

export const projectMoveItems = (state: SidebarProfiles, current: string | null) =>
  moveMenu([
    ...profileItems(state, current),
    ...(current === null
      ? []
      : [{ id: OUTSIDE, label: "Not in a profile", separatorBefore: true } as const]),
  ]);

/** A chat in a folder project moves with its project, so it offers none of its own. */
export function chatMoveItems(state: SidebarProfiles, thread: ProfileThread, isScratch: boolean) {
  if (!hasProfiles(state) || !isScratch) return [];
  const at = profileIdOf(state, thread);
  const groupId = state.chats[threadKeyOf(thread)]?.groupId ?? null;
  return moveMenu(
    state.profiles.flatMap((profile, index): Item[] => [
      {
        id: `profile:to:${profile.id}`,
        label: profile.name,
        checked: at === profile.id && groupId === null,
        separatorBefore: index > 0,
      },
      ...state.groups
        .filter((group) => group.profileId === profile.id)
        .map((group) => ({
          id: `profile:group:${group.id}` as const,
          label: `${profile.name}: ${group.name}`,
          checked: groupId === group.id,
        })),
      { id: `profile:new:${profile.id}`, label: `${profile.name}: new project…` },
    ]),
  );
}

export function runChatMove(id: ProfileMenuId, threadKey: string) {
  const [, kind, target = ""] = id.split(":");
  if (kind === "new") {
    useProfileDialog.getState().show({ kind: "group", group: null, profileId: target, threadKey });
    return;
  }
  changeProfiles((state) => {
    if (kind === "to") return moveChat(state, threadKey, target, null);
    const group = state.groups.find((entry) => entry.id === target);
    return group ? moveChat(state, threadKey, group.profileId, group.id) : state;
  });
}

export const runProjectMove = (id: ProfileMenuId, group: ProfileProjectGroup) =>
  changeProfiles((state) => moveProject(state, group.memberProjectRefs, id.split(":")[2] || null));

/** The menu of a project made of chats. */
export async function showChatGroupMenu(
  state: SidebarProfiles,
  folder: ProfileProjectGroup,
  show: (items: ReadonlyArray<Item>) => Promise<ProfileMenuId | null>,
) {
  const group = state.groups.find((entry) => entry.id === groupIdOfFolder(folder.projectKey));
  if (group === undefined) return;
  const picked = await show([
    { id: "profile:rename", label: "Rename…", icon: "pencil" },
    ...moveMenu(profileItems(state, group.profileId)),
    { id: "profile:delete", label: "Delete project…", icon: "trash", separatorBefore: true },
  ]);
  if (picked === "profile:rename") {
    useProfileDialog.getState().show({ kind: "group", group, profileId: group.profileId });
  } else if (picked === "profile:delete") {
    const confirmed = await ensureLocalApi().dialogs.confirm(
      `Delete the project "${group.name}"?\nNo chat is deleted. Its chats move to Other chats.`,
    );
    if (confirmed) changeProfiles((saved) => deleteGroup(saved, group.id));
  } else if (picked !== null) {
    changeProfiles((saved) =>
      saveGroup(saved, { ...group, profileId: picked.split(":")[2] ?? group.profileId }),
    );
  }
}
