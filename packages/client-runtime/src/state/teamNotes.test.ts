import { TeamId, TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamNote } from "@t3tools/contracts/teamNotes";
import { describe, expect, it } from "vite-plus/test";

import {
  fileNotes,
  notePathInProject,
  projectPathToTeamPath,
  teamNoteLists,
  teamQuestionsForMe,
} from "./teamNotes.ts";

const ME = TeamMemberId.make("me-login");
const SARA = TeamMemberId.make("sara");
const OMAR = TeamMemberId.make("omar");

const note = (noteId: string, fields: Partial<TeamNote> = {}): TeamNote => ({
  noteId,
  from: SARA,
  to: null,
  text: noteId,
  path: null,
  forAgents: false,
  createdAt: "2026-10-12T10:00:00.000Z",
  seenBy: [],
  doneAt: null,
  doneBy: null,
  replies: [],
  decision: null,
  acts: [],
  ...fields,
});

const team = (notes: ReadonlyArray<TeamNote>, solo = false): TeamFeedTeam => ({
  teamId: TeamId.make("team-1"),
  name: "Core",
  solo,
  projects: [],
  me: ME,
  members: [],
  claims: [],
  tasks: [],
  handoffs: [],
  notes,
  sync: { status: solo ? "solo" : "synced", unshared: false, readAt: null },
});

const ids = (notes: ReadonlyArray<TeamNote>) => notes.map((found) => found.noteId);

describe("team note lists", () => {
  it("puts each note in for everyone, for you or from you, and done ones apart", () => {
    const lists = teamNoteLists(
      team([
        note("all"),
        note("to-me", { to: ME, seenBy: [ME] }),
        note("mine-to-omar", { from: ME, to: OMAR, seenBy: [OMAR] }),
        note("mine-to-all", { from: ME }),
        note("done-old", { to: ME, doneAt: "2026-10-12T11:00:00.000Z" }),
        note("done-new", { doneAt: "2026-10-12T12:00:00.000Z" }),
      ]),
    );
    expect(ids(lists.forEveryone)).toEqual(["all"]);
    expect(ids(lists.forYou)).toEqual(["to-me"]);
    expect(ids(lists.fromYou)).toEqual(["mine-to-omar", "mine-to-all"]);
    expect(ids(lists.done)).toEqual(["done-new", "done-old"]);
    // Only notes for this person count as unseen; theirs never do.
    expect(ids(lists.unseen)).toEqual(["all"]);
  });

  it("solo: every open note is to future you, and nothing is unseen", () => {
    const lists = teamNoteLists(
      team(
        [note("a", { from: ME }), note("b", { from: ME, doneAt: "2026-10-12T11:00:00.000Z" })],
        true,
      ),
    );
    expect(ids(lists.forYou)).toEqual(["a"]);
    expect(ids(lists.done)).toEqual(["b"]);
    expect(lists.forEveryone).toEqual([]);
    expect(lists.fromYou).toEqual([]);
    expect(lists.unseen).toEqual([]);
  });
});

describe("note paths", () => {
  it("names a note's path as the project does, case kept, and back", () => {
    expect(notePathInProject(note("a", { path: "apps/web/src/DB" }), "apps/web")).toBe("src/DB");
    expect(notePathInProject(note("a", { path: "apps" }), "apps/web")).toBe("the whole project");
    expect(notePathInProject(note("a"), "")).toBeNull();
    expect(projectPathToTeamPath("./src/db/", "apps/web", null)).toBe("apps/web/src/db/");
    expect(projectPathToTeamPath(" src\\db ", "", null)).toBe("src/db");
  });

  it("reads a pasted full address when it is in the project, and refuses one that is not", () => {
    const at = (typed: string, folder: string) => projectPathToTeamPath(typed, "", folder);
    expect(at("/home/sara/shop/src/app.js", "/home/sara/shop")).toBe("src/app.js");
    expect(at('"C:\\Users\\Sara\\Shop\\README.md"', "c:\\users\\sara\\shop")).toBe("README.md");
    expect(at("/home/sara/shop-old/app.js", "/home/sara/shop")).toBeNull();
    expect(at("D:/notes.txt", "C:/shop")).toBeNull();
    expect(at("/src/app.js", "/home/sara/shop")).toBe("src/app.js");
  });

  it("knows the other ways to write the same address", () => {
    const at = (typed: string, folder = "/home/sara/shop") =>
      projectPathToTeamPath(typed, "", folder);
    const share = "\\\\wsl.localhost\\Ubuntu\\home\\sara\\shop";
    expect(at("~/shop/app.js")).toBe("app.js");
    expect(at("~/other/app.js")).toBeNull();
    expect(at("~/shop/app.js", "/srv/shop")).toBeNull();
    expect(at("file:///home/sara/shop/app.js")).toBe("app.js");
    expect(at("file:///C:/shop/app.js", "C:\\shop")).toBe("app.js");
    expect(at("file:///home/sara/other.js")).toBeNull();
    expect(at(`${share}\\app.js`)).toBe("app.js");
    expect(at(`${share}\\app.js`, share)).toBe("app.js");
    expect(at("/home/sara/shop/app.js", share)).toBe("app.js");
  });

  it("marks only the file or folder a note sits on, open notes only", () => {
    const projectTeam = {
      team: team([
        note("db", { path: "apps/web/src/DB" }),
        note("done", { path: "apps/web/src/db", doneAt: "2026-10-12T11:00:00.000Z" }),
      ]),
      pathPrefix: "apps/web",
    };
    expect(ids(fileNotes(projectTeam, "src/db"))).toEqual(["db"]);
    expect(ids(fileNotes(projectTeam, "src/db/schema.ts"))).toEqual([]);
    expect(ids(fileNotes(projectTeam, "src"))).toEqual([]);
  });

  it("lists the questions asked of this person until they answer or mark them done", () => {
    const question = { chatTitle: "Fix login" };
    const answer = { replyId: "r", by: ME, text: "4000", createdAt: "2026-10-12T11:00:00.000Z" };
    const asked = team([
      note("open", { to: ME, question }),
      note("plain", { to: ME }),
      note("to-omar", { to: OMAR, question }),
      note("answered", { to: ME, question, replies: [answer] }),
      note("done", { to: ME, question, doneAt: "2026-10-12T11:00:00.000Z" }),
      note("my-own", { from: ME, to: SARA, question }),
    ]);
    expect(ids(teamQuestionsForMe(asked))).toEqual(["open"]);
    expect(teamQuestionsForMe({ ...asked, solo: true })).toEqual([]);
  });
});
