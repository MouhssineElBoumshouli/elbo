import { expect, it } from "vite-plus/test";
import { parseDiff } from "./reviewDiff.ts";
import { reviewRisk } from "./reviewRisk.ts";
const diff = (line: number, name: string) =>
  parseDiff("+++ b/app.ts\n@@ -" + line + " +" + line + " @@ function " + name + "()\n-old\n+new");
it.each([
  [2, "go", "same_lines", "high"],
  [8, "run", "same_function", "medium"],
  [8, "go", "same_file", "low"],
] as const)("classifies changes at %i in %s", (n, symbol, kind, severity) => {
  expect(reviewRisk(diff(2, "run"), diff(n, symbol), [], "topic").findings).toMatchObject([
    { overlapKind: kind, severity },
  ]);
});
it("links a removed API to the changed caller in either direction", () => {
  const api = parseDiff(
    "+++ b/lib.ts\n@@ -1 +1 @@\n-export function send() {}\n+export function post() {}",
  );
  const caller = parseDiff("+++ b/client.ts\n@@ -1 +1 @@\n+send()");
  expect(reviewRisk(api, caller, [], "topic").findings[0]).toMatchObject({
    overlapKind: "contract_change",
    severity: "high",
  });
  expect(reviewRisk(caller, api, [], "topic").mergeOrderHint).toContain("topic first");
});
it("keeps a live claim quiet", () => {
  expect(reviewRisk(diff(1, "go"), parseDiff(""), ["app.ts"], "peer").findings[0]?.severity).toBe(
    "low",
  );
});
