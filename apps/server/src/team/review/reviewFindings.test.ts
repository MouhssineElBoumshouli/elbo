import { expect, it } from "vite-plus/test";
import { parseDiff } from "./reviewDiff.ts";
import { cacheKey, rankFindings, staticChecks } from "./reviewFindings.ts";
const { changes } = parseDiff(
  "+++ b/main.ts\n@@ -1 +1,3 @@\n-eval(req.body)\n+eval(req.query)\n+if (x !== true || x !== false) return\n+eval('safe')",
);
it("scans added lines only", () => {
  expect(staticChecks(changes).map((f) => f.lens)).toEqual(["security", "logic"]);
});
it("rejects unrelated evidence and deduplicates across lenses by strongest severity", () => {
  const [f, g] = staticChecks(changes);
  if (!f || !g) throw Error("missing fixtures");
  expect(
    rankFindings(
      [
        { ...g, severity: "low" },
        { ...f, severity: "medium", lens: "logic" },
        f,
        { ...g, path: "other" },
        { ...g, startLine: 99, endLine: 99 },
      ],
      changes,
    ).map((x) => x.severity),
  ).toEqual(["high", "low"]);
});
it("uses stable ordered SHA keys", () => {
  expect(cacheKey("a", "b")).toHaveLength(64);
  expect(cacheKey("a", "b")).toBe(cacheKey("a", "b"));
  expect(cacheKey("a", "b")).not.toBe(cacheKey("b", "a"));
});
