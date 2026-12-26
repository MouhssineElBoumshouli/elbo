import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamMergePair } from "@t3tools/contracts/teamMerging";
import type { TeamReviewResult } from "@t3tools/contracts/teamReview";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { teamReview } from "~/state/teamReview";
import { useAtomCommand } from "~/state/use-atom-command";
import { TeamReviewCard } from "./TeamReviewCard";

export function TeamReviewAction({
  environmentId,
  pair,
}: {
  readonly environmentId: EnvironmentId;
  readonly pair: TeamMergePair;
}) {
  const allowed = useAtomValue(teamReview.start.permissionAtom(environmentId));
  const start = useAtomCommand(teamReview.start);
  const get = useAtomCommand(teamReview.get);
  const cancel = useAtomCommand(teamReview.cancel);
  const [result, setResult] = useState<TeamReviewResult | null>(null);
  const [pending, setPending] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(false);
  const running = result?.status === "running" || result?.status === "queued";
  const live = useRef<{ mounted: boolean; reviewId: string | null; stop: (id: string) => void }>({
    mounted: false,
    reviewId: null,
    stop: () => {},
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The unmount cleanup reads the latest running review from this ref.
  useEffect(() => {
    live.current.reviewId = running && result ? result.reviewId : null;
    live.current.stop = (reviewId) => void cancel({ environmentId, input: { reviewId } });
  }, [running, result, cancel, environmentId]);
  // A remount on a new SHA or leaving the page would otherwise orphan a paid AI review.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Holds the server-side AI review until unmount, then cancels it.
  useEffect(() => {
    const state = live.current;
    state.mounted = true;
    return () => {
      state.mounted = false;
      if (state.reviewId) state.stop(state.reviewId);
      state.reviewId = null;
    };
  }, []);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Keep the polling timer and request alive only while this review is visible.
  useEffect(() => {
    if (!running || !result) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void get(
        { environmentId, input: { reviewId: result.reviewId } },
        { signal: controller.signal },
      ).then((reply) => {
        if (controller.signal.aborted) return;
        if (reply._tag === "Failure" || !reply.value) {
          setError(true);
          setResult(null);
        } else setResult({ ...reply.value });
      });
    }, 900);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [running, result, get, environmentId]);
  if (!allowed) return null;
  const review = (mode: "quick" | "deep") => {
    setPending(true);
    setError(false);
    setExpanded(false);
    void start({
      environmentId,
      input: {
        projectId: pair.projectId,
        threadId: pair.mine.thread.threadId,
        other: pair.other,
        mode,
      },
    }).then((reply) => {
      if (!live.current.mounted) {
        const value = reply._tag === "Failure" ? null : reply.value;
        if (value?.status === "running" || value?.status === "queued")
          live.current.stop(value.reviewId);
        return;
      }
      setPending(false);
      if (reply._tag === "Failure") {
        setError(true);
        setResult(null);
      } else setResult(reply.value);
    });
  };
  return (
    <>
      {" "}
      <Button
        variant="ghost-muted"
        size="xs"
        disabled={pending || running}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {pending ? "Starting…" : "Review"}
      </Button>
      {expanded && (
        <span className="inline-flex items-center gap-1">
          <Button size="xs" variant="outline" onClick={() => review("quick")}>
            Quick · 0 tokens
          </Button>
          <Button
            size="xs"
            variant="outline"
            title="Send diff excerpts to the project model for up to three AI calls"
            onClick={() => review("deep")}
          >
            Deep AI
          </Button>
        </span>
      )}
      {running && result && (
        <Button
          size="xs"
          variant="ghost-muted"
          onClick={() => void cancel({ environmentId, input: { reviewId: result.reviewId } })}
        >
          Cancel
        </Button>
      )}
      {error && <span role="alert"> Review unavailable. Try again.</span>}
      {result && <TeamReviewCard result={result} />}
    </>
  );
}
