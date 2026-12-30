import { NO_SIDEBAR_PROFILES, type SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";
import { describe, expect, it } from "vite-plus/test";

import {
  moveProject,
  deleteGroup,
  deleteProfile,
  draftInCurrentProfile,
  fileNewChats,
  followChat,
  inCurrentProfile,
  profileFolders,
  profileIdOf,
  profileNameTaken,
  saveGroup,
  shiftProfile,
  waitingByProfile,
} from "./profiles.logic";
import { applySorting, placesFromSuggestion, reviewSections } from "./sorting.logic";

const school = { id: "s", name: "School", icon: "cap", color: "blue" };
const work = { id: "w", name: "Work", icon: "case", color: "green" };
const chat = (id: string, projectId = "scratch") => ({ environmentId: "e", id, projectId });
const scratch = {
  projectKey: "scratch",
  displayName: "No project",
  isScratch: true,
  memberProjects: ["x"],
  memberProjectRefs: [{ environmentId: "e", projectId: "scratch" }],
};
const site = {
  projectKey: "site",
  displayName: "Site",
  memberProjects: ["y"],
  memberProjectRefs: [{ environmentId: "e", projectId: "site" }],
};
const state: SidebarProfiles = {
  ...NO_SIDEBAR_PROFILES,
  profiles: [school, work],
  groups: [{ id: "g", name: "Optimization", profileId: "s" }],
  projects: { "e:site": "w" },
  chats: {
    "e:a": { profileId: "s", groupId: "g" },
    "e:b": { profileId: "s", groupId: null },
  },
  current: "s",
};
const threads = [chat("a"), chat("b"), chat("c"), chat("d", "site")];
const drawn = (current: string | null, listed = threads) =>
  profileFolders({ state: { ...state, current }, groups: [scratch, site], threads: listed }).map(
    (folder) => [
      folder.heading,
      folder.group.displayName,
      folder.threads.map(({ id }) => id).join(),
    ],
  );

describe("folders", () => {
  it("lists one profile's projects, keeping empty ones", () => {
    const own = threads.filter((thread) => inCurrentProfile(state, thread));
    expect(drawn("s", own)).toEqual([
      [null, "Optimization", "a"],
      [null, "Other chats", "b"],
    ]);
    expect(drawn("w", [])).toEqual([[null, "Site", ""]]);
  });

  it("lists every chat once under its profile when everything is shown", () => {
    expect(drawn(null)).toEqual([
      ["School", "Optimization", "a"],
      [null, "Other chats", "b"],
      ["Work", "Site", "d"],
      ["Not in a profile", "Chats", "c"],
    ]);
  });

  it("keeps a project without chats when everything is shown", () => {
    expect(drawn(null, [])).toContainEqual(["Work", "Site", ""]);
  });
});

describe("new and opened chats", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  const fresh = { createdAt: "2026-12-20T11:59:00Z", isScratch: true };

  it("files a chat started here, in the project it was started from", () => {
    const filed = fileNewChats(state, [{ ...chat("n"), ...fresh }], now, () => "chat-group:g");
    expect(filed.chats["e:n"]).toEqual({ profileId: "s", groupId: "g" });
  });

  it("leaves old chats, sorted chats and chats started from everything alone", () => {
    const old = { ...chat("c"), createdAt: "2026-12-01T00:00:00Z", isScratch: true };
    expect(fileNewChats(state, [old, { ...chat("b"), ...fresh }], now, () => null)).toBe(state);
    const all = { ...state, current: null };
    expect(fileNewChats(all, [{ ...chat("n"), ...fresh }], now, () => null)).toBe(all);
  });

  it("files a new project with its first chat", () => {
    const first = { ...chat("n", "app"), ...fresh, isScratch: false };
    expect(fileNewChats(state, [first], now, () => null).projects["e:app"]).toBe("s");
  });

  it("leaves a project that already had chats where it is", () => {
    const next = { ...chat("n", "app"), ...fresh, isScratch: false };
    expect(fileNewChats(state, [next], now, () => null, [chat("old", "app")])).toBe(state);
    const archived = { ...next, projectCreatedAt: "2026-12-01T00:00:00Z" };
    expect(fileNewChats(state, [archived], now, () => null)).toBe(state);
  });

  it("shows the profile of the chat that opens", () => {
    expect(followChat(state, chat("d", "site")).current).toBe("w");
    expect(followChat(state, chat("a"))).toBe(state);
    expect(followChat(state, chat("c")).current).toBeNull();
  });
});

it("knows when another profile has the name", () => {
  expect(profileNameTaken(state, { id: null, name: " school " })).toBe(true);
  expect(profileNameTaken(state, { id: "s", name: "School" })).toBe(false);
});

it("counts waiting chats by profile", () => {
  expect([...waitingByProfile(state, [chat("a"), chat("d", "site"), chat("c")])]).toEqual([
    ["s", 1],
    ["w", 1],
    [null, 1],
  ]);
});

it("keeps chats when a project or profile is deleted or moved", () => {
  expect(deleteGroup(state, "g").chats["e:a"]).toEqual({ profileId: "s", groupId: null });
  expect(profileIdOf(deleteProfile(state, "s"), chat("a"))).toBeNull();
  expect(deleteProfile(state, "s").current).toBeNull();
  const moved = saveGroup(state, { id: "g", name: "Optimization", profileId: "w" });
  expect(profileIdOf(moved, chat("a"))).toBe("w");
  expect(shiftProfile(state, "w", -1).profiles.map(({ id }) => id)).toEqual(["w", "s"]);
  expect(shiftProfile(state, "w", 1)).toBe(state);
});

describe("sorting", () => {
  const items = [
    { key: "e:a", title: "A", projectRefs: null },
    { key: "e:c", title: "C", projectRefs: null },
    { key: "site", title: "Site", projectRefs: site.memberProjectRefs },
  ];
  const places = placesFromSuggestion(
    {
      places: [
        { key: "e:a", profile: "School", group: "optimization" },
        { key: "site", profile: "Work", group: "Sites" },
        { key: "e:c", profile: "Gone", group: null },
      ],
    },
    [school, work],
    items,
  );

  it("reuses a project by name and leaves what has no place", () => {
    const sorted = applySorting(state, [school, work], items, places, () => "new");
    expect(sorted.groups).toEqual(state.groups);
    expect(sorted.chats["e:a"]).toEqual({ profileId: "s", groupId: "g" });
    expect(sorted.projects["e:site"]).toBe("w");
    expect(sorted.chats["e:c"]).toBeUndefined();
  });

  it("makes the profiles and projects of a first sorting", () => {
    const first = applySorting(NO_SIDEBAR_PROFILES, [school, work], items, places, () => "new");
    expect(first.profiles).toEqual([school, work]);
    expect(first.groups).toEqual([{ id: "new", name: "optimization", profileId: "s" }]);
    expect(first.current).toBe("s");
  });

  it("reviews by profile with the unsorted last", () => {
    expect(
      reviewSections([school, work], items, places).map((section) => [
        section.profile?.name ?? null,
        section.groups.map((group) => group.name),
      ]),
    ).toEqual([
      ["School", ["optimization"]],
      ["Work", [null]],
      [null, [null]],
    ]);
  });
});

describe("draftInCurrentProfile", () => {
  const draft = (projectId: string) => ({ environmentId: "e", projectId });

  it("keeps another profile's draft out, and shows it again under everything", () => {
    expect(draftInCurrentProfile(state, draft("site"))).toBe(false);
    expect(draftInCurrentProfile({ ...state, current: "w" }, draft("site"))).toBe(true);
    expect(draftInCurrentProfile({ ...state, current: null }, draft("site"))).toBe(true);
  });

  it("never hides a draft that belongs to no profile yet", () => {
    expect(draftInCurrentProfile(state, draft("scratch"))).toBe(true);
  });
});

it("takes a project out of its profile again", () => {
  const ref = { environmentId: "e", projectId: "site" };
  const inside = moveProject(state, [ref], "w");
  expect(inside.projects["e:site"]).toBe("w");
  expect(moveProject(inside, [ref], null).projects).not.toHaveProperty("e:site");
});
