import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { TeamFile, TeamId, type TeamTask, TeamMemberId } from "@t3tools/contracts/team";
import type { ThreadPullRequestLink } from "@t3tools/contracts/threadPullRequest";
import { assert, describe, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as TeamService from "./TeamService.ts";
import * as TeamTaskProgress from "./TeamTaskProgress.ts";
import * as TeamTasks from "./TeamTasks.ts";
import { makeTeamOrigin, testTeamServiceLayer, useTeamOrigin } from "./testing/teamState.ts";

const ENVIRONMENT_ID = EnvironmentId.make("environment-1");
const TEAM_FILE = TeamFile.make({ teamId: TeamId.make("team-1"), name: "Core" });
const teamId = TEAM_FILE.teamId;
const thread = { environmentId: ENVIRONMENT_ID, threadId: ThreadId.make("thread-a") };

const pullRequest = (state: "open" | "merged", updatedAt: string): ThreadPullRequestLink => ({
  host: "github.com",
  repository: "acme/app",
  number: 3,
  url: "https://github.com/acme/app/pull/3",
  source: "created",
  linkedAt: updatedAt,
  snapshot: {
    state,
    title: "PR 3",
    headBranch: "feature",
    baseBranch: "main",
    isDraft: false,
    updatedAt,
    syncedAt: updatedAt,
  },
  stack: null,
});

const harness = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-tasks-" });
  useTeamOrigin(
    checkout,
    makeTeamOrigin(yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-origin-" })),
  );
  let shell: Partial<OrchestrationV2ThreadShell> | null = null;
  const context = yield* Layer.build(
    Layer.mergeAll(
      TeamTasks.layer.pipe(
        Layer.provideMerge(
          testTeamServiceLayer({
            environmentId: ENVIRONMENT_ID,
            stateDirectory: yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-state-" }),
          }),
        ),
      ),
      Layer.mock(Orchestrator.OrchestratorV2)({
        getThreadShell: () => Effect.sync(() => shell as OrchestrationV2ThreadShell | null),
      }),
      Layer.mock(ServerEnvironment.ServerEnvironment)({
        getEnvironmentId: Effect.succeed(ENVIRONMENT_ID),
      }),
    ),
  );
  const teams = yield* TeamService.TeamService.pipe(Effect.provide(context));
  yield* teams.ensureTeam({ teamFile: TEAM_FILE, checkout });
  const tasks = yield* TeamTasks.TeamTasks.pipe(Effect.provide(context));
  const check = yield* TeamTaskProgress.make.pipe(Effect.provide(context));
  return {
    act: tasks.act,
    check,
    setShell: (next: typeof shell) => {
      shell = next;
    },
    only: teams.listTasks(teamId).pipe(Effect.map((all): TeamTask => all[0]!)),
  };
});

describe("the task board", () => {
  it.effect("follows a task from its chat's first message to its merged pull request", () =>
    Effect.gen(function* () {
      const board = yield* harness;
      yield* board.act({ _tag: "add", teamId, title: "Login page", note: "", ownerMemberId: null });
      const added = yield* board.only;
      assert.strictEqual(added.status, "todo");
      assert.isNull(added.ownerMemberId);

      yield* board.act({ _tag: "start", teamId, taskId: added.taskId, thread });
      yield* board.check;
      const started = yield* board.only;
      // Nothing was sent in the chat yet.
      assert.strictEqual(started.status, "todo");
      assert.isNotNull(started.ownerMemberId);

      yield* TestClock.adjust("1 minute");
      const now = yield* DateTime.now;
      const ran = {
        latestRunId: "run-1",
        latestRunRequestedAt: now,
      } as unknown as Partial<OrchestrationV2ThreadShell>;
      board.setShell({ ...ran, pullRequests: [] });
      yield* board.check;
      assert.strictEqual((yield* board.only).status, "in_progress");

      const at = DateTime.formatIso(now);
      board.setShell({ ...ran, pullRequests: [pullRequest("open", at)] });
      yield* board.check;
      assert.strictEqual((yield* board.only).status, "in_review");

      // Moved back by hand: it stays there while nothing new happens.
      yield* board.act({ _tag: "change", teamId, taskId: added.taskId, status: "in_progress" });
      yield* board.check;
      assert.strictEqual((yield* board.only).status, "in_progress");

      board.setShell({ ...ran, pullRequests: [pullRequest("merged", at)] });
      yield* board.check;
      assert.strictEqual((yield* board.only).status, "done");

      const again = yield* Effect.flip(
        board.act({ _tag: "start", teamId, taskId: added.taskId, thread }),
      );
      assert.strictEqual(again.message, "This task is already done.");
    }).pipe(Effect.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))),
  );

  it.effect("changes the words of a task, and deletes it for good", () =>
    Effect.gen(function* () {
      const board = yield* harness;
      yield* board.act({ _tag: "add", teamId, title: "Logn", note: "a", ownerMemberId: null });
      const { taskId } = yield* board.only;
      yield* board.act({ _tag: "change", teamId, taskId, title: "Login", note: "" });
      const changed = yield* board.only;
      assert.strictEqual(changed.title, "Login");
      assert.isNull(changed.note);

      yield* board.act({ _tag: "delete", teamId, taskId });
      assert.isUndefined(yield* board.only);
      const again = yield* Effect.flip(board.act({ _tag: "delete", teamId, taskId }));
      assert.strictEqual(again.message, "This task is gone.");
    }).pipe(Effect.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))),
  );

  it.effect("a task whose chat was deleted can be started again", () =>
    Effect.gen(function* () {
      const board = yield* harness;
      yield* board.act({ _tag: "add", teamId, title: "Login", note: "", ownerMemberId: null });
      const { taskId } = yield* board.only;
      yield* board.act({ _tag: "start", teamId, taskId, thread });
      yield* board.act({ _tag: "change", teamId, taskId, status: "in_progress" });
      board.setShell({ deletedAt: yield* DateTime.now });
      yield* board.check;
      const open = yield* board.only;
      assert.strictEqual(open.status, "todo");
      assert.isNull(open.thread);
    }).pipe(Effect.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))),
  );

  it("does not let two people start the same task", () => {
    const sara = TeamMemberId.make("sara");
    const omar = TeamMemberId.make("omar");
    const name = () => "Sara";
    const started = { status: "in_progress", ownerMemberId: sara } as const;
    assert.strictEqual(
      TeamTasks.startProblem(started, omar, name),
      "Sara already started this task.",
    );
    assert.isNull(TeamTasks.startProblem(started, sara, name));
    assert.isNull(TeamTasks.startProblem({ status: "todo", ownerMemberId: sara }, omar, name));
  });
});
