// oxlint-disable effecttsgo/node-builtin-import -- checks both platforms' path rules.
import * as NodePath from "node:path";

import { assert, it } from "@effect/vitest";

import { soloTeamRoot } from "./soloTeamRoot.ts";

it("keeps unrelated No project chats apart", () => {
  const scratchRoot = "C:\\Users\\me\\.elbo\\scratch";
  const rootOf = (chat: string) =>
    soloTeamRoot(
      {
        scratchRoot,
        projectRoot: "c:\\Users\\me\\.elbo\\scratch",
        workingFolder: `${scratchRoot}\\${chat}`,
      },
      NodePath.win32,
    );
  const fileIn = (chat: string) =>
    NodePath.win32.relative(rootOf(chat), `${scratchRoot}\\${chat}\\index.html`);
  assert.equal(fileIn("one"), "one\\index.html");
  assert.equal(fileIn("two"), "two\\index.html");
});

it("keeps worktrees of a real project comparable", () => {
  assert.equal(
    soloTeamRoot(
      { scratchRoot: "/h/.elbo/scratch", projectRoot: "/code/app", workingFolder: "/wt/app-1" },
      NodePath.posix,
    ),
    "/wt/app-1",
  );
});
