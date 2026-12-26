// oxlint-disable effecttsgo/node-builtin-import -- a temp origin per test, made and removed synchronously.
// team-layer: a team project with a friend's copy, and one chat that shares into it.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { EnvironmentId, ProjectId, RunId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ServerCommand } from "@t3tools/contracts/orchestrationV2";
import { TeamFile, TeamId } from "@t3tools/contracts/team";
import type { TeamCombinedCheck } from "@t3tools/contracts/teamMerging";
import type { TeamShareInput } from "@t3tools/contracts/teamShare";
import { afterEach, beforeEach } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import * as TeamCombineCheck from "../TeamCombineCheck.ts";
import * as TeamOrchestrator from "../teamOrchestrator.testkit.ts";
import * as TeamService from "../TeamService.ts";
import { git, initRepo, writeFile } from "../testing/gitRepo.ts";
import {
  makeTeamOrigin,
  TestTeamGitLayer,
  testTeamServiceLayer,
  useTeamOrigin,
} from "../testing/teamState.ts";
import * as TeamShare from "./TeamShare.ts";

export const ENVIRONMENT_ID = EnvironmentId.make("environment-1");
const PROJECT_ID = ProjectId.make("project-1");
export const TEAM_ID = TeamId.make("team-1");
const TEAM_FILE = TeamFile.make({ teamId: TEAM_ID, name: "Club" });
export const CHAT = ThreadId.make("thread-chat");
export const IN_PROJECT_FOLDER = ThreadId.make("thread-in-project-folder");

let originRoot = "";
let originUrl = "";
beforeEach(() => {
  originRoot = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-team-share-origin-"));
  originUrl = makeTeamOrigin(originRoot);
});
afterEach(() => NodeFS.rmSync(originRoot, { recursive: true, force: true }));

export const makeHarness = Effect.fn("makeTeamShareHarness")(
  function* () {
    const fs = yield* FileSystem.FileSystem;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-share-" });
    initRepo(root, {
      "app.js": "one\ntwo\nthree\nfour\nfive\n",
      ".team/team.json": `{ "teamId": "${TEAM_ID}", "name": "Club" }`,
      ".team/rulebook.md": "# Rules\n\n## Check\n\n`pnpm typecheck`\n",
    });
    useTeamOrigin(root, originUrl);
    git(root, "push", "--quiet", "origin", "main");
    const copy = NodePath.join(originRoot, "chat-copy");
    git(root, "worktree", "add", "--quiet", "-b", "t3/chat", copy, "main");
    const yassin = NodePath.join(originRoot, "yassin");
    git(originRoot, "clone", "--quiet", "-b", "main", originUrl, yassin);

    const orchestration = yield* Layer.build(TeamOrchestrator.layer);
    yield* Effect.gen(function* () {
      yield* TeamOrchestrator.seedThread({
        projectId: PROJECT_ID,
        threadId: CHAT,
        workspaceRoot: root,
        worktreePath: copy,
      });
      yield* TeamOrchestrator.seedThread({
        projectId: PROJECT_ID,
        threadId: IN_PROJECT_FOLDER,
        workspaceRoot: root,
      });
    }).pipe(Effect.provide(orchestration));

    let runs = 0;
    const run = (status: "running" | "completed" | "interrupted") =>
      TeamOrchestrator.setRun({
        threadId: CHAT,
        runId: RunId.make(`run-${runs}`),
        ordinal: runs + 1,
        status,
      }).pipe(Effect.provide(orchestration));
    const problem = yield* Ref.make<string | undefined>(undefined);
    const dispatched = yield* Ref.make<ReadonlyArray<OrchestrationV2ServerCommand>>([]);
    const dependencies = Layer.mergeAll(
      testTeamServiceLayer({
        environmentId: ENVIRONMENT_ID,
        stateDirectory: yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-share-state-" }),
      }),
      TestTeamGitLayer,
      Layer.succeedContext(orchestration),
      TeamOrchestrator.layerRecordingDispatch(dispatched, orchestration, (command) =>
        command.type === "thread.stop" && runs > 0
          ? run("interrupted").pipe(Effect.orDie)
          : Effect.void,
      ),
      Layer.mock(TeamCombineCheck.TeamCombineCheck)({
        checkResult: (request) =>
          Ref.get(problem).pipe(
            Effect.map((message): TeamCombinedCheck => ({
              mineCommit: request.mineCommit,
              otherCommit: request.otherCommit,
              status: message === undefined ? "clean" : "broken",
              errors: message === undefined ? [] : [{ message, side: "both" }],
              errorCount: message === undefined ? 0 : 1,
              checkedAt: "2026-12-22T10:00:00.000Z",
            })),
          ),
      }),
      Layer.mock(ServerEnvironment.ServerEnvironment)({
        getEnvironmentId: Effect.succeed(ENVIRONMENT_ID),
      }),
    ).pipe(
      Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "t3-team-share-home-" })),
      Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
    );
    const context = yield* Layer.build(TeamShare.layer.pipe(Layer.provideMerge(dependencies)));
    const teams = yield* TeamService.TeamService.pipe(Effect.provide(context));
    yield* teams.ensureTeam({ teamFile: TEAM_FILE, checkout: root });
    const service = yield* TeamShare.TeamShare.pipe(Effect.provide(context));
    return {
      copy,
      root,
      yassin,
      origin: NodePath.join(originRoot, "origin.git"),
      dispatched: Ref.get(dispatched),
      teams,
      act: (_tag: TeamShareInput["_tag"]) => service.act({ _tag, threadId: CHAT }),
      look: (threadId: ThreadId = CHAT) => service.stage(threadId),
      refused: (_tag: TeamShareInput["_tag"]) =>
        service.act({ _tag, threadId: CHAT }).pipe(
          Effect.flip,
          Effect.map((error) => error.detail),
        ),
      aiStarts: Effect.suspend(() => {
        runs++;
        return run("running");
      }),
      aiEnds: Effect.suspend(() => run("completed")),
      aiIsCutOff: Effect.suspend(() => run("interrupted")),
      asked: Ref.get(dispatched).pipe(
        Effect.map((commands) =>
          commands.flatMap((command) =>
            command.type === "message.dispatch" ? [command.text] : [],
          ),
        ),
      ),
      findProblem: (message: string | undefined) => Ref.set(problem, message),
      yassinShares: (files: Readonly<Record<string, string>>, title: string) => {
        for (const [file, contents] of Object.entries(files)) writeFile(yassin, file, contents);
        git(yassin, "add", "-A");
        git(
          yassin,
          "-c",
          "user.name=Yassin",
          "commit",
          "--quiet",
          "--author=Yassin <y@example.com>",
          "-m",
          title,
        );
        git(yassin, "push", "--quiet", "origin", "main");
      },
      shared: (file: string) => {
        git(yassin, "fetch", "--quiet", "origin");
        return git(yassin, "show", `origin/main:${file}`);
      },
      mine: (file: string) => NodeFS.readFileSync(NodePath.join(copy, file), "utf8"),
    };
  },
  Effect.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);
