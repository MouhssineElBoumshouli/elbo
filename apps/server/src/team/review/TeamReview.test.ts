import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { TeamId } from "@t3tools/contracts/team";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as ServerConfig from "../../config.ts";
import { ProjectService } from "../../project/ProjectService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import { TeamMergeCheck } from "../TeamMergeCheck.ts";
import { TeamService } from "../TeamService.ts";
import { commitAll, git, initRepo, writeFile } from "../testing/gitRepo.ts";
import { make } from "./TeamReview.ts";
import { deepReview, ReviewModelRunner } from "./ReviewModelRunner.ts";
import { parseDiff } from "./reviewDiff.ts";
import { staticChecks } from "./reviewFindings.ts";

const model = { instanceId: ProviderInstanceId.make("codex"), model: "test" };
const gitLayer = GitVcsDriver.layer.pipe(
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-review-" })),
  Layer.provideMerge(VcsProcess.layer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);
const projectId = ProjectId.make("test");
const makeReview = (root: string, run: ReviewModelRunner["Service"]["run"]) => {
  const now = "2026-12-01T00:00:00.000Z";
  return make.pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.mock(ProjectService)({
          getShell: () =>
            Effect.succeedSome({
              id: projectId,
              title: "Test",
              workspaceRoot: root,
              defaultModelSelection: model,
              scripts: [],
              createdAt: now,
              updatedAt: now,
            }),
        }),
        Layer.mock(TeamMergeCheck)({
          placeOf: () =>
            Effect.succeedSome({
              teamId: TeamId.make("test"),
              repoRoot: root,
              teamRoot: root,
            }),
          findPair: () => Effect.undefined,
        }),
        Layer.mock(TeamService)({ listActiveClaims: () => Effect.succeed([]) }),
        Layer.mock(ReviewModelRunner)({ run }),
      ),
    ),
  );
};
it.layer(gitLayer)((it) => {
  it.effect(
    "compares HEAD with local branches, caches commits, rejects stale pairs and cancels AI",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const root = yield* fs.makeTempDirectoryScoped();
        initRepo(root, { "test.ts": "old\n" });
        git(root, "checkout", "-qb", "peer");
        writeFile(root, "test.ts", "peer\n");
        commitAll(root, "peer");
        git(root, "checkout", "-qb", "mine", "main");
        writeFile(root, "test.ts", "eval(req.body)\n");
        commitAll(root, "mine");
        const review = yield* makeReview(root, () => Effect.never);
        const input = {
          projectId,
          other: { _tag: "base", branch: "peer", commit: "peer" },
        } as const;
        const first = yield* review.start(input);
        assert.deepStrictEqual(
          first.findings.map((f) => f.lens),
          ["integration", "security"],
        );
        assert.isTrue((yield* review.start(input)).cached);
        assert.strictEqual(
          (yield* review.start({
            ...input,
            other: { ...input.other, branch: "main", commit: "main" },
          })).findings.length,
          1,
        );
        assert.strictEqual(
          (yield* review.start({ ...input, threadId: ThreadId.make("gone") })).status,
          "stale",
        );
        const deep = yield* review.start({ ...input, mode: "deep" });
        assert.strictEqual(deep.status, "running");
        assert.isTrue((yield* review.cancel(deep)).cancelled);
        assert.strictEqual((yield* review.get(deep))?.status, "cancelled");
        assert.isFalse((yield* review.cancel(deep)).cancelled);
        assert.strictEqual(git(root, "status", "--porcelain"), "");
      }),
  );
  it.effect("never overwrites a finished review when cancelled", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const root = yield* fs.makeTempDirectoryScoped();
      initRepo(root, { "test.ts": "old\n" });
      git(root, "checkout", "-qb", "peer");
      writeFile(root, "test.ts", "peer\n");
      commitAll(root, "peer");
      git(root, "checkout", "-q", "main");
      const review = yield* makeReview(root, () => Effect.never);
      const done = yield* review.start({
        projectId,
        other: { _tag: "base", branch: "peer", commit: "peer" },
      });
      assert.strictEqual(done.status, "complete");
      assert.deepStrictEqual(yield* review.cancel(done), { cancelled: false });
      assert.strictEqual((yield* review.get(done))?.status, "complete");
    }),
  );
});
it.effect("runs two lenses and lets the verifier disprove candidates", () =>
  Effect.gen(function* () {
    const patch = "+++ b/x\n@@ -1 +1 @@\n+eval(req.body)";
    const rows = staticChecks(parseDiff(patch).changes);
    const calls: string[] = [];
    const result = yield* deepReview(
      (_, lens, prompt) => {
        calls.push(lens);
        assert.include(prompt, "untrusted");
        return Effect.succeed(lens === "security" ? rows : []);
      },
      model,
      patch,
      "",
    );
    assert.deepStrictEqual(calls.toSorted(), ["logic", "security", "verifier"]);
    assert.deepStrictEqual(result.findings, []);
  }),
);
it.effect("skips verification without candidates and reports unavailable lenses", () =>
  Effect.gen(function* () {
    const result = yield* deepReview(
      (_, lens) => (lens === "logic" ? Effect.fail("offline") : Effect.succeed([])),
      model,
      "",
      "",
    );
    assert.deepStrictEqual(result.notes, ["AI logic review unavailable."]);
  }),
);
it.effect("gives each lens its own finding ids and verifies by exact id", () =>
  Effect.gen(function* () {
    const patch = "+++ b/x\n@@ -1 +1 @@\n+eval(req.body)";
    const [row] = staticChecks(parseDiff(patch).changes);
    if (!row) return assert.fail("expected a static finding");
    const result = yield* deepReview(
      (_, lens) =>
        Effect.succeed(
          lens === "verifier"
            ? [{ ...row, id: "security:x:1:0", title: "Reworded by the verifier" }]
            : [{ ...row, id: "1" }],
        ),
      model,
      patch,
      "",
    );
    assert.deepStrictEqual(
      result.findings.map((f) => [f.id, f.lens, f.verified]),
      [["security:x:1:0", "security", true]],
    );
  }),
);
