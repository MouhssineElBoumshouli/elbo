import { assert, describe, it } from "@effect/vitest";

import { gitReason, parseIncoming, pullSafety, teamUpdate } from "./teamLatest.logic.ts";

const log = [
  "\x1eMouhssine\x1fPlan: Saved pins\n.team/plan.md\n.team/decisions/0002-release.md\nAGENTS.md\n",
  "\x1eOmar\x1fFix login\nsrc/auth/session.ts\n",
].join("");

describe("Get the latest", () => {
  it("names the teammate when shared files changed, and the newest share otherwise", () => {
    const commits = parseIncoming(log);
    assert.deepStrictEqual(commits[1], {
      author: "Omar",
      subject: "Fix login",
      files: ["src/auth/session.ts"],
    });
    assert.deepStrictEqual(teamUpdate(commits), {
      from: "Mouhssine",
      text: "New plan from Mouhssine.",
    });
    assert.isNull(teamUpdate([]));
    const work = { author: "Omar", subject: "Share: Fix login", files: ["a.ts"] };
    assert.include(teamUpdate([work])?.text, "Omar shared “Fix login”.");
    assert.include(teamUpdate([work, commits[1]!])?.text, "“Fix login” and 1 more.");
    assert.deepStrictEqual(
      teamUpdate([{ author: "Sara", subject: "Rule", files: [".team/rulebook.md"] }])?.text,
      "New team files from Sara.",
    );
  });

  it("pulls only when nothing of the person's can be overwritten", () => {
    const incoming = [".team/plan.md", "AGENTS.md", "src/auth/session.ts"];
    assert.deepStrictEqual(
      pullSafety({ incomingFiles: incoming, unsavedFiles: ["src/app.ts"], ahead: 0 }),
      {
        safe: true,
      },
    );
    const overwrite = pullSafety({
      incomingFiles: incoming,
      unsavedFiles: ["AGENTS.md"],
      ahead: 0,
    });
    assert.isFalse(overwrite.safe);
    assert.match(overwrite.safe ? "" : overwrite.reason, /unsaved changes to AGENTS\.md/u);
    const diverged = pullSafety({ incomingFiles: incoming, unsavedFiles: [], ahead: 2 });
    assert.match(
      diverged.safe ? "" : diverged.reason,
      /2 saved versions that GitHub doesn't have/u,
    );
  });
});

describe("gitReason", () => {
  it("names the file in the way instead of only 'Aborting'", () => {
    const said = gitReason(
      "error: Your local changes to the following files would be overwritten by merge:\n\tapp.js\nPlease commit your changes or stash them before you merge.\nAborting\n",
    );
    assert.include(said, "app.js");
    assert.notInclude(said, "Aborting");
    assert.include(gitReason(""), "Try again");
  });
});
