import { expect, it } from "vite-plus/test";
import { parseDiff } from "./reviewDiff.ts";
it.each([
  "function read()",
  "def read():",
  "pub fn read()",
  "func (s Store) read()",
  "const read = () =>",
])("finds the enclosing symbol in %s", (header) => {
  const d = parseDiff("+++ b/a file\n@@ -3,2 +4,2 @@ " + header + "\n context\n-old\n+new", 8);
  expect(d.changes.map((c) => [c.path, c.line, c.base, c.symbol])).toEqual([
    ["a file", 4, 4, "read"],
    ["a file", 5, 4, "read"],
  ]);
  expect(d.snippet).toHaveLength(8);
  expect(d.truncated).toBe(true);
});
it("keeps deleted files and separate insertion anchors", () => {
  const d = parseDiff(
    "diff --git a/a b/a\n+++ /dev/null\n@@ -1 +0,0 @@\n-old\ndiff --git a/b b/b\n+++ b/b\n@@ -8,0 +9 @@\n+new",
  );
  expect(d.changes.map((c) => [c.path, c.base])).toEqual([
    ["a", 1],
    ["b", 9],
  ]);
});
it("ignores body-only changes and detects interface field edits", () => {
  const d = parseDiff(
    "+++ b/a.ts\n@@ -1 +1 @@\n-export function x() {return 1}\n+export function x() {return 2}\n@@ -8 +8 @@ export interface Item {\n-id:number\n+id:string",
  );
  expect(d.changes.map((c) => c.contract)).toEqual([undefined, undefined, "Item", "Item"]);
});
