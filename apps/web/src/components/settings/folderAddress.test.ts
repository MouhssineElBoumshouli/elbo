import { expect, it } from "vite-plus/test";

import { isFolderAddress } from "./folderAddress";

it.each(["", "/srv/work", "~", "~/worktrees", "D:\\worktrees", "d:/worktrees", "\\\\nas\\work"])(
  "accepts %j",
  (text) => {
    expect(isFolderAddress(text)).toBe(true);
  },
);

it.each(["relative/dir", "worktrees", "D:worktrees", "~name"])("refuses %j", (text) => {
  expect(isFolderAddress(text)).toBe(false);
});
