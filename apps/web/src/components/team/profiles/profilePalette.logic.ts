// team-layer: the profile actions the command palette offers: switching profile, and moving the
// open chat (or its project, for a chat in a project folder) to another profile.
import type { SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";

import {
  currentProfile,
  hasProfiles,
  moveChat,
  moveProject,
  type ProfileThread,
  profileIdOf,
  showProfile,
  threadKeyOf,
} from "./profiles.logic";

export interface PaletteChat {
  readonly thread: ProfileThread;
  /** A chat without a project folder moves alone; any other moves with its project. */
  readonly isScratch: boolean;
}

export interface ProfilePaletteAction {
  readonly id: string;
  readonly title: string;
  readonly searchTerms: ReadonlyArray<string>;
  /** The profile the action leads to; null is Everything. */
  readonly profileId: string | null;
  readonly apply: (state: SidebarProfiles) => SidebarProfiles;
}

export function profilePaletteActions(
  state: SidebarProfiles,
  chat: PaletteChat | null,
): ReadonlyArray<ProfilePaletteAction> {
  if (!hasProfiles(state)) return [];
  const current = currentProfile(state)?.id ?? null;
  const targets = [
    ...state.profiles.map((profile) => ({ id: profile.id as string | null, name: profile.name })),
    { id: null, name: "Everything" },
  ];
  const switches = targets
    .filter((target) => target.id !== current)
    .map((target): ProfilePaletteAction => ({
      id: `switch:${target.id ?? "everything"}`,
      title: `Switch to ${target.name}`,
      searchTerms: ["profile", "switch", target.name],
      profileId: target.id,
      apply: (saved) => showProfile(saved, target.id),
    }));
  if (chat === null) return switches;
  const at = profileIdOf(state, chat.thread);
  const moves = state.profiles
    .filter((profile) => profile.id !== at)
    .map((profile): ProfilePaletteAction => ({
      id: `move:${profile.id}`,
      title: chat.isScratch
        ? `Move this chat to ${profile.name}`
        : `Move this chat's project to ${profile.name}`,
      searchTerms: ["move", "profile", profile.name],
      profileId: profile.id,
      apply: (saved) =>
        chat.isScratch
          ? moveChat(saved, threadKeyOf(chat.thread), profile.id, null)
          : moveProject(saved, [chat.thread], profile.id),
    }));
  return [...switches, ...moves];
}
