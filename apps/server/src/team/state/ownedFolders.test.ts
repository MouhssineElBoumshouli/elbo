import { describe, expect, it } from "vite-plus/test";

import { staleOwnedPaths } from "./ownedFolders.ts";

describe("staleOwnedPaths", () => {
  const mine = ["writers/sara/env-a.json", "copies/sara/env-a/keep.json"];

  it("drops this server's copies it no longer has, and nothing else", () => {
    const tree = [
      "team.json",
      "writers/sara/env-a.json",
      "writers/omar/env-b.json",
      "copies/sara/env-a/keep.json",
      "copies/sara/env-a/old.json",
      "copies/sara/env-other/theirs.json",
      "copies/omar/env-b/old.json",
    ];
    expect(staleOwnedPaths(tree, mine)).toEqual(["copies/sara/env-a/old.json"]);
  });

  it("drops nothing before this server has a writer file", () => {
    expect(staleOwnedPaths(["copies/sara/env-a/old.json"], [])).toEqual([]);
  });
});
