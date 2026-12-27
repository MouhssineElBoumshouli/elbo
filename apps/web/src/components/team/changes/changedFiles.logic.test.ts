import type { VcsStatusResult } from "@t3tools/contracts/git";
import { RunId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import { changedFiles } from "./changedFiles.logic";
import { madePages } from "./madePages.logic";

const status = (files: ReadonlyArray<string>, rootPath = "/work/quiz") =>
  ({
    workingTree: { rootPath, files: files.map((path) => ({ path, insertions: 1, deletions: 0 })) },
  }) as unknown as VcsStatusResult;

describe("changedFiles", () => {
  it("puts pages first and splits a name from its folder", () => {
    const files = changedFiles({
      compared: undefined,
      status: status(["css/style.css", "about.html"]),
      cwd: "/work/quiz",
    });
    expect(files.map(({ name, folder, openPath }) => [name, folder, openPath])).toEqual([
      ["about.html", "", "about.html"],
      ["style.css", "css", "css/style.css"],
    ]);
  });

  it("offers nothing to open for a deleted file or one outside this chat's folder", () => {
    const files = changedFiles({
      compared: [
        { path: "gone.md", previousPath: null, changeType: "deleted", additions: 0, deletions: 3 },
        { path: "other/a.md", previousPath: null, changeType: "new", additions: 1, deletions: 0 },
      ],
      status: status([], "/work"),
      cwd: "/work/quiz",
    });
    expect(files.map(({ what, openPath }) => [what, openPath])).toEqual([
      ["deleted", null],
      ["new", null],
    ]);
  });
});

describe("madePages", () => {
  const file = (path: string, kind = "added") => ({ path, kind, additions: 1, deletions: 0 });
  const run = RunId.make("run-2");

  it("lists only the pages of the newest answer that still exist", () => {
    const summaries = [
      { runId: RunId.make("run-1"), files: [file("old.html")] },
      { runId: run, files: [file("quiz.html"), file("style.css"), file("gone.html", "deleted")] },
    ];
    expect(madePages(summaries, run)).toEqual(["quiz.html"]);
    expect(madePages(summaries, RunId.make("run-3"))).toEqual([]);
  });
});
