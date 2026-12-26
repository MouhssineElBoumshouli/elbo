import type { TeamReviewResult } from "@t3tools/contracts/teamReview";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

export function TeamReviewCard({ result }: { readonly result: TeamReviewResult }) {
  const [all, setAll] = useState(false);
  const { findings, coverage } = result;
  const counts = (["high", "medium", "low"] as const).flatMap((level) => {
    const n = findings.filter((f) => f.severity === level).length;
    return n ? [n + " " + level] : [];
  });
  return (
    <span className="mt-2 block rounded-lg border bg-card p-3 text-xs text-card-foreground">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <strong role="status">
          Review · {counts.length ? counts.join(" · ") : result.summary}
          {counts.length && result.status !== "complete" ? " · " + result.status : ""}
        </strong>
        <span className="text-muted-foreground">
          {coverage.reviewedFiles}/{coverage.totalFiles} files{result.cached ? " · cached" : ""}
        </span>
      </span>
      {coverage.notes.map((note) => (
        <span key={note} className="mt-1 block text-warning-foreground">
          {note}
        </span>
      ))}
      {result.mergeOrderHint && (
        <span className="mt-2 block rounded-md bg-muted px-2 py-1.5">{result.mergeOrderHint}</span>
      )}
      {(all ? findings : findings.slice(0, 3)).map((f) => (
        <span key={f.id} className="mt-2 block border-t pt-2 wrap-anywhere">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-medium",
                f.severity === "high"
                  ? "bg-destructive/10 text-destructive"
                  : f.severity === "medium"
                    ? "bg-warning/10 text-warning-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {f.severity}
            </span>
            <span className="text-muted-foreground">
              {f.lens}
              {!f.verified ? " · unverified" : ""}
            </span>
            <code>
              {f.path}:{f.startLine}
            </code>
          </span>
          <strong className="mt-1 block">{f.title}</strong>
          <span className="block">
            {f.trigger} {f.impact}
          </span>
          <span className="block text-muted-foreground">{f.suggestion}</span>
          <details className="mt-1">
            <summary className="cursor-pointer rounded ring-inset focus-visible:ring-2">
              Evidence
            </summary>
            <code className="block whitespace-pre-wrap rounded bg-muted p-2">{f.evidence}</code>
          </details>
        </span>
      ))}
      {findings.length > 3 && (
        <Button size="xs" variant="ghost-muted" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : "Show " + (findings.length - 3) + " more"}
        </Button>
      )}
    </span>
  );
}
