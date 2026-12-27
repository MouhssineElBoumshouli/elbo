import type { VcsStatusResult } from "@t3tools/contracts/git";
import { describe, expect, it } from "vite-plus/test";

import { changedFiles } from "./changedFiles.logic";
import { madePages, pagesInChat } from "./madePages.logic";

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

  it("names files from this chat's folder and leaves out the rest of the repository", () => {
    const files = changedFiles({
      compared: [
        {
          path: "quiz/pages/gone.md",
          previousPath: null,
          changeType: "deleted",
          additions: 0,
          deletions: 3,
        },
        { path: "other/a.md", previousPath: null, changeType: "new", additions: 1, deletions: 0 },
        { path: "quiz/b.md", previousPath: null, changeType: "new", additions: 1, deletions: 0 },
      ],
      status: status([], "/work"),
      cwd: "/work/quiz",
    });
    expect(files.map(({ what, name, folder, openPath }) => [what, name, folder, openPath])).toEqual(
      [
        ["new", "b.md", "", "b.md"],
        ["deleted", "gone.md", "pages", null],
      ],
    );
  });
});

describe("madePages", () => {
  const file = (path: string, kind = "added") => ({ path, kind, additions: 1, deletions: 0 });
  const answer = (...files: ReturnType<typeof file>[]) => ({ files });

  it("lists only the pages of the last answer that changed files", () => {
    const old = answer(file("old.html"));
    const newest = answer(file("quiz.html"), file("a.css"), file("gone.html", "deleted"));
    expect(madePages([old, newest])).toEqual(["quiz.html"]);
    expect(madePages([old, answer(file("a.css"))])).toEqual([]);
  });

  it("keeps the page through answers that change nothing", () => {
    const page = answer(file("quiz.html"));
    expect(madePages([page, answer()])).toEqual(["quiz.html"]);
  });

  it("opens a page from the chat's own folder when the repository starts above it", () => {
    expect(
      pagesInChat(
        ["chats/my-chat/site/draft.html", "chats/other-chat/theirs.html"],
        "C:/Users/sara/work",
        "C:\\Users\\sara\\work\\chats\\my-chat",
      ),
    ).toEqual([{ name: "draft.html", folder: "site", openPath: "site/draft.html" }]);
  });
});
