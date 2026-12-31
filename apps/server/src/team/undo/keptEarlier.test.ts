// team-layer
import { describe, expect, it } from "vite-plus/test";

import { type Change, GONE, keptStretches, parseChanges, pickKept } from "./keptEarlier.ts";

describe("keptStretches", () => {
  it("finds nothing to keep when no message was undone before", () => {
    expect(keptStretches(0, [1, 2], [])).toEqual([]);
    expect(keptStretches(3, [4, 5], [2, 3])).toEqual([]);
  });

  it("finds each place an undone message stood: first, in between and last", () => {
    expect(keptStretches(0, [2, 3, 6], [1, 4, 5, 7])).toEqual([
      { ended: 0, sent: 2 },
      { ended: 3, sent: 6 },
      { ended: 6, sent: null },
    ]);
  });

  it("keeps a folder as it is when no message undone now changed it", () => {
    expect(keptStretches(1, [], [2])).toEqual([{ ended: 1, sent: null }]);
  });
});

describe("pickKept", () => {
  const id = "a".repeat(40);
  const change = (path: string, mode = "100644") => ({ path, mode, id });
  const changes = [change("first.js"), change("kept.js"), change("both.js")];
  const by = (...files: ReadonlyArray<Change>) => new Map(files.map((file) => [file.path, file]));

  it("keeps what an earlier undo kept, and names what an undone message changed too", () => {
    expect(
      pickKept({
        changes,
        inTarget: [],
        kept: by(change("kept.js"), change("both.js"), change("same as before.js")),
        undone: by(change("first.js"), change("both.js")),

        ignoreCase: false,
      }),
    ).toEqual({ stay: [changes[1], changes[2]], mixed: ["both.js"] });
  });

  const gone = (path: string) => change(path, GONE);
  const back = (kept: ReadonlyArray<Change>, undone: ReadonlyArray<Change>, ignoreCase = false) =>
    pickKept({ changes: [], inTarget: [], kept: by(...kept), undone: by(...undone), ignoreCase })
      .stay;

  it("brings back a kept file that an undone message deleted", () => {
    const [kept] = changes;
    expect(back([kept!], [gone("first.js")])).toEqual([kept]);
    // Deleted by the person, or by a message whose work was kept.
    expect(back([kept!], [])).toEqual([]);
    expect(back([kept!], [change("first.js")])).toEqual([]);
    expect(back([gone("first.js")], [gone("first.js")])).toEqual([]);
  });

  it("never brings one back where something else stood", () => {
    const [file, inside] = [change("notes"), change("notes/old.txt")];
    expect(back([file, inside], [gone("notes/old.txt")])).toEqual([]);
    expect(back([file, inside], [gone("notes")])).toEqual([]);
    expect(back([change("App.js"), gone("app.js")], [gone("App.js")], true)).toEqual([]);
    expect(back([change("notes/a.txt"), change("notes/b.txt")], [gone("notes/a.txt")])).toEqual([
      change("notes/a.txt"),
    ]);
  });

  const pickBack = (
    file: Change,
    inTarget: ReadonlyArray<string> | null,
    changes: ReadonlyArray<Change>,
    ignoreCase = false,
  ) => pickKept({ changes, inTarget, kept: by(file), undone: by(gone(file.path)), ignoreCase });

  it("brings one back whatever the person put in its place by hand, which goes", () => {
    const todo = change("notes/todo.md");
    expect(pickBack(todo, [], [change("notes")]).stay).toEqual([todo]);
  });

  it("never lets one that comes back cost a file of the point to go back to", () => {
    const [file, inside] = [change("notes"), change("notes/old.txt")];
    for (const [kept, other] of [
      [file, inside],
      [inside, file],
    ] as const) {
      // Deleted by hand, changed by hand, and put back by hand just as it was.
      for (const changes of [[gone(other.path)], [other], []]) {
        expect(pickBack(kept, [other.path], changes).stay).toEqual([]);
        expect(pickBack(kept, [other.path.toUpperCase()], [], true).stay).toEqual([]);
      }
    }
    expect(pickBack(file, null, []).stay).toEqual([]);
  });

  it("brings back the kept version of a file that had another spelling", () => {
    const file = change("app.js");
    for (const changes of [[gone("App.js")], []]) {
      const { stay, mixed } = pickBack(file, ["App.js"], changes, true);
      expect(stay.map(({ path, mode }) => [path, mode])).toEqual([
        ["app.js", "100644"],
        ["App.js", GONE],
      ]);
      expect(mixed).toEqual([]);
    }
  });

  it("does not put a file back in the place of one that stays", () => {
    const [folder, file] = [change("config/index.ts"), gone("Config")];
    const pick = (ignoreCase: boolean, inTarget: ReadonlyArray<string> | null) =>
      pickKept({
        changes: [file, folder],
        inTarget,
        kept: by(folder),
        undone: by(file),
        ignoreCase,
      }).stay.map(({ path, mode }) => [path, mode]);
    for (const inTarget of [["Config"], null]) {
      expect(pick(true, inTarget)).toEqual([
        [folder.path, folder.mode],
        ["Config", GONE],
      ]);
      expect(pick(false, inTarget)).toEqual([[folder.path, folder.mode]]);
    }
    const typed = change("app.js");
    expect(
      pickKept({
        changes: [typed],
        inTarget: [],
        kept: by(change("App.js")),
        undone: by(gone("App.js")),
        ignoreCase: true,
      }).stay,
    ).toEqual([typed]);
  });

  it("keeps and names everything when it cannot tell what was kept", () => {
    expect(
      pickKept({ changes, inTarget: [], kept: null, undone: new Map(), ignoreCase: false }),
    ).toEqual({ stay: changes, mixed: ["first.js", "kept.js", "both.js"] });
  });

  it("treats two spellings as one file where the computer does", () => {
    const renamed = [change("App.js", "000000"), change("app.js")];
    const input = { changes: renamed, inTarget: ["App.js"], kept: by(change("app.js")) };
    const pick = (ignoreCase: boolean) => pickKept({ ...input, undone: by(), ignoreCase }).stay;
    expect(pick(true)).toEqual(renamed);
    expect(pick(false)).toEqual([renamed[1]]);
  });
});

it("parseChanges reads names with spaces and line breaks", () => {
  const [before, after] = ["1".repeat(40), "2".repeat(40)];
  expect(
    parseChanges(
      `:100644 100755 ${before} ${after} M\0my file.sh\0:100644 000000 ${before} ${"0".repeat(40)} D\0a\nb\0`,
    ),
  ).toEqual([
    { path: "my file.sh", mode: "100755", id: after },
    { path: "a\nb", mode: "000000", id: "0".repeat(40) },
  ]);
});
