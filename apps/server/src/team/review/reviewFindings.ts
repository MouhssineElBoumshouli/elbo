// oxlint-disable effecttsgo/node-builtin-import -- synchronous SHA-256 keeps cache keys pure.
import * as NodeCrypto from "node:crypto";
import type { TeamReviewFinding as Finding } from "@t3tools/contracts/teamReview";
import type { Change } from "./reviewDiff.ts";

export const cacheKey = (...parts: ReadonlyArray<unknown>) =>
  NodeCrypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const rank = { high: 0, medium: 1, low: 2 };
export function rankFindings(items: readonly Finding[], changes: readonly Change[]) {
  const evidence = new Map<string, Set<number>>();
  for (const c of changes) {
    const lines = evidence.get(c.path) ?? new Set<number>();
    lines.add(c.line);
    evidence.set(c.path, lines);
  }
  const seen = new Set<string>();
  return items
    .toSorted((a, b) => rank[a.severity] - rank[b.severity])
    .flatMap((f) => {
      const lines = evidence.get(f.path);
      if (
        !lines?.has(f.startLine) ||
        !lines.has(f.endLine) ||
        f.endLine < f.startLine ||
        !f.evidence.trim()
      )
        return [];
      const id = cacheKey(f.path, f.startLine, f.overlapKind ?? f.title.trim().toLowerCase());
      if (seen.has(id)) return [];
      seen.add(id);
      return [{ ...f, id }];
    });
}

export function staticChecks(changes: readonly Change[]): Finding[] {
  const results: Finding[] = [];
  for (const c of changes) {
    if (!c.added) continue;
    const unsafe = /^\s*(?:return\s+)?eval\s*\(\s*(?:req(?:uest)?\.|location\.|userInput\b)/.test(
      c.text,
    );
    const equal = /^\s*if\s*\(\s*(\w+)\s*!==?\s*(\w+)\s*\|\|\s*\1\s*!==?\s*(\w+)\s*\)/.exec(c.text);
    const impossible =
      equal &&
      equal[2] !== equal[3] &&
      /^(?:true|false|null|undefined|\d+)$/.test(equal[2] ?? "") &&
      /^(?:true|false|null|undefined|\d+)$/.test(equal[3] ?? "");
    if (!unsafe && !impossible) continue;
    results.push({
      id: "static",
      severity: "high",
      lens: unsafe ? "security" : "logic",
      path: c.path,
      startLine: c.line,
      endLine: c.line,
      title: unsafe ? "Untrusted input reaches eval" : "Condition always passes",
      trigger: unsafe
        ? "Request or browser data is evaluated as code."
        : "Either inequality is true for every input.",
      impact: unsafe ? "An attacker could execute code." : "The fallback path is unreachable.",
      suggestion: unsafe ? "Parse data without evaluating it." : "Use && to exclude both values.",
      evidence: c.text.trim().slice(0, 240),
      verified: true,
    });
  }
  return results;
}
