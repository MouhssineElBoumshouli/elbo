// @effect-diagnostics nodeBuiltinImport:off
import * as NodeCrypto from "node:crypto";

import { describe, expect, it } from "vite-plus/test";

import { changedOnDisk } from "./changedOnDisk.ts";

const hash = (text: string) => NodeCrypto.createHash("sha256").update(text).digest("hex");

describe("changedOnDisk", () => {
  it("lets a save through when the file still holds a text the editor knows", () => {
    expect(changedOnDisk("old", "mine", [hash("older"), hash("old")])).toBe(false);
  });

  it("refuses to erase a text the editor never saw", () => {
    expect(changedOnDisk("theirs", "mine", [hash("old")])).toBe(true);
  });

  it("refuses to bring back a file someone deleted", () => {
    expect(changedOnDisk(null, "mine", [hash("old")])).toBe(true);
  });

  it("is not a change when the file already holds the new text", () => {
    expect(changedOnDisk("mine", "mine", [hash("old")])).toBe(false);
  });

  it("ignores the byte order mark readers never see", () => {
    expect(changedOnDisk("\uFEFFold", "mine", [hash("old")])).toBe(false);
  });
});
