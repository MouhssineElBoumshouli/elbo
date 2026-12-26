import { NO_SIDEBAR_PROFILES, type SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";
import { describe, expect, it } from "vite-plus/test";

import { profilePaletteActions } from "./profilePalette.logic";
import { profileIdOf } from "./profiles.logic";

const state: SidebarProfiles = {
  ...NO_SIDEBAR_PROFILES,
  profiles: [
    { id: "s", name: "School", icon: "cap", color: "blue" },
    { id: "p", name: "Personal", icon: "home", color: "orange" },
  ],
  current: "s",
};
const thread = { environmentId: "e", id: "t", projectId: "proj" };
const titles = (chat: Parameters<typeof profilePaletteActions>[1]) =>
  profilePaletteActions(state, chat).map((action) => action.title);

describe("profilePaletteActions", () => {
  it("offers nothing without profiles", () => {
    expect(profilePaletteActions(NO_SIDEBAR_PROFILES, null)).toEqual([]);
  });

  it("switches to every other profile and to Everything", () => {
    expect(titles(null)).toEqual(["Switch to Personal", "Switch to Everything"]);
    const everything = profilePaletteActions(state, null).at(-1)!;
    expect(everything.apply(state).current).toBeNull();
  });

  it("moves a chat without a folder on its own", () => {
    const move = profilePaletteActions(state, { thread, isScratch: true }).find(
      (action) => action.title === "Move this chat to Personal",
    )!;
    const moved = move.apply(state);
    expect(profileIdOf(moved, thread)).toBe("p");
    expect(moved.projects).toEqual({});
  });

  it("moves a folder chat with its project", () => {
    const move = profilePaletteActions(state, { thread, isScratch: false }).find(
      (action) => action.title === "Move this chat's project to School",
    )!;
    expect(profileIdOf(move.apply(state), thread)).toBe("s");
  });

  it("does not offer the profile the chat is already in", () => {
    const moved = { ...state, chats: { "e:t": { profileId: "p", groupId: null } } };
    expect(
      profilePaletteActions(moved, { thread, isScratch: true }).map((action) => action.title),
    ).not.toContain("Move this chat to Personal");
  });
});
