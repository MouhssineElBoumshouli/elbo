import type {
  TeamReviewFinding as Finding,
  TeamReviewOverlapKind,
} from "@t3tools/contracts/teamReview";
import type { Change, Diff } from "./reviewDiff.ts";

function overlap(
  c: Change,
  kind: TeamReviewOverlapKind,
  title: string,
  trigger: string,
  impact: string,
  suggestion: string,
): Finding {
  return {
    id: kind,
    overlapKind: kind,
    severity: kind === "same_file" ? "low" : kind === "same_function" ? "medium" : "high",
    lens: "integration",
    path: c.path,
    startLine: c.line,
    endLine: c.line,
    title,
    trigger,
    impact,
    suggestion,
    evidence: c.text.trim().slice(0, 240) || "Blank line changed",
    verified: true,
  };
}
function dependencies(source: Diff, target: Diff) {
  const refs = new Map<string, Change>();
  for (const c of target.changes)
    if (c.added) for (const name of c.text.match(/\w+/g) ?? []) refs.set(name, c);
  const found = new Map<string, Finding>();
  for (const c of source.changes) {
    if (!c.contract) continue;
    const ref = refs.get(c.contract);
    if (!ref || ref.contract === c.contract) continue;
    found.set(
      c.contract,
      overlap(
        c,
        "contract_change",
        "Check " + c.contract,
        c.path + " changes an export used by " + ref.path + ":" + ref.line + ".",
        "The caller may no longer match the signature.",
        "Update the caller and run its tests.",
      ),
    );
  }
  return [...found.values()];
}

export function reviewRisk(mine: Diff, other: Diff, claims: readonly string[], label: string) {
  const left = dependencies(mine, other),
    right = dependencies(other, mine);
  const findings = [...left, ...right];
  const bases = new Set(other.changes.map((c) => JSON.stringify([c.path, c.base])));
  const symbols = new Set(
    other.changes.filter((c) => c.symbol).map((c) => JSON.stringify([c.path, c.symbol])),
  );
  const best = new Map<string, Finding>();
  const claimed = new Set(claims);
  for (const c of mine.changes) {
    const prev = best.get(c.path);
    if (prev?.severity === "high") continue;
    if (bases.has(JSON.stringify([c.path, c.base])))
      best.set(
        c.path,
        overlap(
          c,
          "same_lines",
          "Shared lines",
          "Both sides edit near base line " + c.base + ".",
          "One edit could overwrite the other.",
          "Resolve both edits together.",
        ),
      );
    else if (c.symbol && symbols.has(JSON.stringify([c.path, c.symbol])))
      best.set(
        c.path,
        overlap(
          c,
          "same_function",
          "Shared function",
          "Both sides edit " + c.symbol + ".",
          "The edits may depend on different behavior.",
          "Test both changes together.",
        ),
      );
    else if (!prev && (other.files.has(c.path) || claimed.has(c.path)))
      best.set(
        c.path,
        overlap(
          c,
          "same_file",
          "Shared file",
          other.files.has(c.path)
            ? "Both sides touch this file."
            : "A teammate has an active claim here.",
          "Independent edits can usually merge safely.",
          "Check the combined diff.",
        ),
      );
  }
  findings.push(...best.values());
  const contract = left.length !== right.length;
  const first = contract
    ? left.length > right.length
    : other.changes.length === 0 ||
      (mine.changes.length > 0 && mine.changes.length <= other.changes.length);
  const mergeOrderHint =
    !mine.changes.length || !other.changes.length
      ? null
      : "Merge " +
        (first ? "your changes" : label) +
        " first. " +
        (contract
          ? "Land the shared API before its callers."
          : mine.changes.length === other.changes.length
            ? "Both changes are the same size."
            : "Start with the smaller change to simplify the rebase.");
  return { findings, mergeOrderHint };
}
