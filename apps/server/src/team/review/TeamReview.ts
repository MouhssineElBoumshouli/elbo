import * as SecureRandom from "effect/crypto/SecureRandom";
import type { TeamReviewResult as Result, TeamReviewStart } from "@t3tools/contracts/teamReview";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Option from "effect/Option";
import { ProjectService } from "../../project/ProjectService.ts";
import { GitVcsDriver } from "../../vcs/GitVcsDriver.ts";
import { TeamService } from "../TeamService.ts";
import { TeamMergeCheck } from "../TeamMergeCheck.ts";
import { BoundedCache } from "../TeamMergeModel.ts";
import { parseDiff } from "./reviewDiff.ts";
import { reviewRisk } from "./reviewRisk.ts";
import { cacheKey, rankFindings, staticChecks } from "./reviewFindings.ts";
import { ReviewModelRunner, deepReview, runnerLayer } from "./ReviewModelRunner.ts";

type Id = { readonly reviewId: string };
const terminal = new Set<Result["status"]>(["complete", "partial", "failed", "stale", "cancelled"]);
export class TeamReview extends Context.Service<
  TeamReview,
  {
    start: (input: TeamReviewStart) => Effect.Effect<Result>;
    get: (id: Id) => Effect.Effect<Result | null>;
    cancel: (id: Id) => Effect.Effect<{ cancelled: boolean }>;
  }
>()("t3/team/review/TeamReview") {}

function empty(
  reviewId: string,
  otherCommit: string,
  summary: string,
  status: Result["status"] = "failed",
): Result {
  return {
    reviewId,
    status,
    mineCommit: "",
    otherCommit,
    summary,
    findings: [],
    cached: false,
    mergeOrderHint: null,
    coverage: { reviewedFiles: 0, totalFiles: 0, lensesRun: [], truncated: false, notes: [] },
  };
}

export const make = Effect.gen(function* () {
  const path = yield* Path.Path;
  const git = yield* GitVcsDriver;
  const teams = yield* TeamService;
  const projects = yield* ProjectService;
  const merges = yield* TeamMergeCheck;
  const runner = yield* ReviewModelRunner;
  const scope = yield* Effect.scope;
  const history = new BoundedCache<Result>(100);
  const cache = new BoundedCache<Result>(50);
  const active = new Map<string, Fiber.Fiber<void>>();
  const save = (result: Result) => {
    history.set(result.reviewId, result);
    return result;
  };
  const start = Effect.fn("TeamReview.start")(
    function* (input: TeamReviewStart) {
      const id = SecureRandom.uuidV4Unsafe();
      const { projectId, threadId, other } = input;
      const failed = empty(
        id,
        other.commit,
        "Could not compare these commits. Check that both are available locally.",
      );
      const deep = input.mode === "deep";
      const project = yield* projects.getShell(projectId);
      const place = yield* merges.placeOf(projectId);
      if (Option.isNone(project) || Option.isNone(place)) return save(failed);
      const { repoRoot: cwd, teamId } = place.value;
      const model = project.value.defaultModelSelection;
      const run = (...args: string[]) =>
        git.execute({
          operation: "team.review",
          cwd,
          args,
          timeoutMs: 5000,
          maxOutputBytes: 1000000,
          appendTruncationMarker: true,
        });
      const pair = threadId ? yield* merges.findPair(projectId, threadId, other) : undefined;
      if (threadId && pair?.other.commit !== other.commit)
        return save({
          ...failed,
          status: "stale",
          summary: "This pair changed. Refresh and review again.",
        });
      const resolve = (ref: string) =>
        run("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").pipe(
          Effect.map((r) => r.stdout.trim()),
        );
      if (!/^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/.test(other.commit)) return save(failed);
      const [mineCommit, otherCommit] = yield* Effect.all(
        [resolve(pair?.mine.commit ?? "HEAD"), resolve(other.commit)],
        { concurrency: 2 },
      );
      const claims = yield* teams.listActiveClaims(teamId).pipe(Effect.orElseSucceed(() => []));
      const paths = claims
        .filter((c) =>
          other._tag === "branch"
            ? c.memberId === other.memberId
            : other._tag === "chat" && c.thread.threadId === other.thread.threadId,
        )
        .flatMap((c) =>
          c.paths.map((file) =>
            path.relative(cwd, path.join(place.value.teamRoot, file)).replaceAll("\\", "/"),
          ),
        )
        .toSorted();
      const label = other._tag === "chat" ? other.title : other.branch;
      const key = cacheKey(
        projectId,
        mineCommit,
        otherCommit,
        paths,
        label,
        deep,
        deep ? model : null,
      );
      const hit = cache.get(key);
      if (hit) return save({ ...hit, reviewId: id, cached: true });
      const base = (yield* run("merge-base", mineCommit, otherCommit)).stdout.trim();
      const diff = (sha: string) =>
        run(
          "-c",
          "core.quotePath=false",
          "diff",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          base,
          sha,
          "--",
        );
      const [a, b] = yield* Effect.all([diff(mineCommit), diff(otherCommit)], { concurrency: 2 });
      const mine = parseDiff(a.stdout),
        theirs = parseDiff(b.stdout);
      const changes = [...mine.changes, ...theirs.changes];
      const risk = reviewRisk(mine, theirs, paths, label);
      const all = [...risk.findings, ...staticChecks(changes)];
      const totalFiles = new Set([...mine.files, ...theirs.files]).size;
      const reviewedFiles = new Set(changes.map((c) => c.path)).size;
      const truncated =
        a.stdoutTruncated || b.stdoutTruncated || (deep && (mine.truncated || theirs.truncated));
      const finish = (extra: Result["findings"], notes: string[]): Result => {
        const ranked = rankFindings([...all, ...extra], changes);
        if (truncated) notes.push("Diff limit reached.");
        if (reviewedFiles < totalFiles) notes.push("Some files have no text changes to inspect.");
        if (ranked.length > 100) notes.push("Showing the first 100 findings.");
        const findings = ranked.slice(0, 100);
        const result: Result = {
          reviewId: id,
          status: notes.length ? "partial" : "complete",
          mineCommit,
          otherCommit,
          findings,
          summary: findings.length
            ? findings.length + " findings"
            : notes.length
              ? "Incomplete review"
              : "All clear",
          mergeOrderHint: risk.mergeOrderHint,
          coverage: {
            reviewedFiles,
            totalFiles,
            lensesRun: ["integration", "logic", "security"],
            truncated,
            notes,
          },
          cached: false,
        };
        if (!notes.length) cache.set(key, result);
        return save(result);
      };
      if (!deep) return finish([], []);
      if (!model) return finish([], ["Set a project default model for Deep AI."]);
      if (active.size >= 3) return finish([], ["Three AI reviews are already running."]);
      const running = save({
        ...failed,
        coverage: {
          reviewedFiles,
          totalFiles,
          lensesRun: ["integration", "logic", "security"],
          truncated,
          notes: [],
        },
        mineCommit,
        otherCommit,
        status: "running",
        summary: "Reviewing with AI…",
        findings: rankFindings(all, changes).slice(0, 100),
        mergeOrderHint: risk.mergeOrderHint,
      });
      const work = deepReview(runner.run, model, mine.snippet, theirs.snippet).pipe(
        Effect.tap(({ findings, notes }) =>
          Effect.sync(() => {
            if (!active.delete(id)) return;
            finish(findings, notes);
          }),
        ),
        Effect.asVoid,
        Effect.ensuring(
          Effect.sync(() => {
            active.delete(id);
          }),
        ),
      );
      const fiber = yield* Effect.forkIn(work, scope);
      active.set(id, fiber);
      return running;
    },
    Effect.orElseSucceed(() =>
      save(empty(SecureRandom.uuidV4Unsafe(), "", "Could not read the project or Git history.")),
    ),
  );
  const cancel = Effect.fn("TeamReview.cancel")(function* ({ reviewId }: Id) {
    const fiber = active.get(reviewId);
    const result = history.get(reviewId);
    if (!fiber || (result && terminal.has(result.status))) return { cancelled: false };
    active.delete(reviewId);
    if (result) save({ ...result, status: "cancelled", summary: "Review cancelled" });
    yield* Fiber.interrupt(fiber);
    return { cancelled: true };
  });
  return {
    start,
    get: ({ reviewId }: Id) => Effect.sync(() => history.get(reviewId) ?? null),
    cancel,
  };
});
export const layer = Layer.effect(TeamReview, make).pipe(Layer.provide(runnerLayer));
