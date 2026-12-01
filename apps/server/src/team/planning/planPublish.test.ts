import { assert, describe, it } from "@effect/vitest";

import { porcelainPaths, shareBlockedText, shareCommit, sharePaths } from "./planPublish.ts";

describe("share commit", () => {
  it("holds exactly the files the save changes", () => {
    assert.deepStrictEqual(
      sharePaths([
        { path: ".team/plan.md", status: "new" },
        { path: ".team/decisions/0001-signed-cookies.md", status: "unchanged" },
        { path: ".team/decisions/0002-storage.md", status: "new" },
        { path: "AGENTS.md", status: "changed" },
      ]),
      [".team/plan.md", ".team/decisions/0002-storage.md", "AGENTS.md"],
    );
  });

  it("refuses a file that already has the person's own changes, and leaves other changes alone", () => {
    const dirty = porcelainPaths(" M AGENTS.md\n?? src/app.ts\nR  old.md -> docs/new.md\n");
    assert.deepStrictEqual(dirty, ["AGENTS.md", "src/app.ts", "docs/new.md"]);
    const commit = shareCommit([".team/plan.md", "AGENTS.md"], dirty);
    assert.deepStrictEqual(commit.blocked, ["AGENTS.md"]);
    assert.match(
      shareBlockedText(commit.blocked) ?? "",
      /^AGENTS\.md has your own unsaved changes/u,
    );
    assert.deepStrictEqual(shareCommit([".team/plan.md"], dirty).blocked, []);
    assert.isNull(shareBlockedText([]));
  });
});
