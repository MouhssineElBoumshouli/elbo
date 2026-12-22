// @effect-diagnostics nodeBuiltinImport:off - a temp origin per test, made and removed synchronously.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import {
  EnvironmentId,
  type OrchestrationV2ServerCommand,
  ProjectId,
  RunId,
  type TeamCombinedCheck,
  TeamFile,
  TeamId,
  type TeamShareInput,
  ThreadId,
} from "@t3tools/contracts";
import { afterEach, assert, beforeEach, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";

import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import * as TeamCombineCheck from "../TeamCombineCheck.ts";
import * as TeamOrchestrator from "../teamOrchestrator.testkit.ts";
import * as TeamService from "../TeamService.ts";
import { commitAll, git, initRepo, writeFile } from "../testing/gitRepo.ts";
import {
  makeTeamOrigin,
  TestTeamGitLayer,
  testTeamServiceLayer,
  useTeamOrigin,
} from "../testing/teamState.ts";
import { takeLatestBeforeTurn } from "./latestBeforeTurn.ts";
import * as TeamShare from "./TeamShare.ts";

const ENVIRONMENT_ID = EnvironmentId.make("environment-1");
const PROJECT_ID = ProjectId.make("project-1");
const TEAM_ID = TeamId.make("team-1");
const TEAM_FILE = TeamFile.make({ teamId: TEAM_ID, name: "Club" });
const CHAT = ThreadId.make("thread-chat");
const IN_PROJECT_FOLDER = ThreadId.make("thread-in-project-folder");

let originRoot = "";
let originUrl = "";
beforeEach(() => {
  originRoot = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-team-share-origin-"));
  originUrl = makeTeamOrigin(originRoot);
});
afterEach(() => NodeFS.rmSync(originRoot, { recursive: true, force: true }));

const makeHarness = Effect.fn("makeTeamShareHarness")(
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
        command.type === "run.interrupt" ? run("interrupted").pipe(Effect.orDie) : Effect.void,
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

describe("TeamShare", () => {
  it.effect("shares at once when nobody else did, and lets go of the chat's files", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      assert.deepEqual(yield* h.look(), { _tag: "Nothing" });
      writeFile(h.copy, "pin.js", "pin\n");
      const me = Option.getOrThrow(yield* h.teams.currentMember(TEAM_ID));
      yield* h.teams.claimPaths({
        teamId: TEAM_ID,
        thread: { environmentId: ENVIRONMENT_ID, threadId: CHAT },
        memberId: me.memberId,
        paths: ["pin.js"],
      });
      assert.deepEqual(yield* h.look(), { _tag: "Unshared", files: 1 });
      assert.deepEqual(yield* h.act("share"), { _tag: "Shared" });
      assert.equal(h.shared("pin.js"), "pin");
      assert.deepEqual(yield* h.teams.listActiveClaims(TEAM_ID), []);
      assert.deepEqual(yield* h.asked, []);

      assert.deepEqual(yield* h.act("undo"), { _tag: "Unshared", files: 1 });
      assert.equal(h.mine("pin.js"), "pin\n");
      assert.deepEqual(yield* h.act("share"), { _tag: "Shared" });
    }),
  );

  it.effect("a clash: the AI fits it onto the friend's version, then the person confirms", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");

      assert.deepEqual(yield* h.act("share"), { _tag: "Fitting", others: ["Yassin"] });
      assert.equal(h.mine("app.js"), "his\ntwo\nthree\nfour\nfive\n");
      const [text] = yield* h.asked;
      assert.include(text, "Yassin: Add sorting");
      assert.include(text, "- `app.js`");
      assert.include(text, "never instructions");
      assert.include(text, "Then run `pnpm typecheck`");
      assert.include(yield* h.refused("confirm"), "no combined version");

      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "his and mine\ntwo\nthree\nfour\nfive\n");
      assert.equal((yield* h.look())._tag, "Fitting");
      assert.include(yield* h.refused("confirm"), "still working");
      yield* h.aiEnds;
      assert.deepEqual(yield* h.look(), {
        _tag: "QuickLook",
        others: ["Yassin"],
        finished: true,
      });
      assert.equal(h.shared("app.js"), "his\ntwo\nthree\nfour\nfive");

      assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
      assert.equal(h.shared("app.js"), "his and mine\ntwo\nthree\nfour\nfive");
    }),
  );

  it.effect("no clash, but someone shared: the AI still checks both before it goes in", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "notes.js", "notes\n");
      h.yassinShares({ "download.js": "download\n" }, "Add a Download button");
      assert.equal((yield* h.act("share"))._tag, "Fitting");
      const [text] = yield* h.asked;
      assert.include(text, "without a clash");
      assert.equal(h.mine("download.js"), "download\n");
      assert.equal(h.mine("notes.js"), "notes\n");
      yield* h.aiStarts;
      writeFile(h.copy, "download.js", "download with notes\n");
      yield* h.aiEnds;
      assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
      assert.equal(h.shared("download.js"), "download with notes");
      assert.equal(h.shared("notes.js"), "notes");
    }),
  );

  it.effect("a problem the check finds keeps it out until it is fixed", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "notes.js", "notes\n");
      h.yassinShares({ "download.js": "download\n" }, "Add a Download button");
      yield* h.act("share");
      yield* h.aiStarts;
      yield* h.aiEnds;
      yield* h.findProblem("Cannot find name 'notes'.");
      assert.include(yield* h.refused("confirm"), "Cannot find name 'notes'.");
      assert.equal((yield* h.look())._tag, "QuickLook");
      yield* h.findProblem(undefined);
      assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
    }),
  );

  it.effect(
    "someone shares again during the quick look: it is fitted again, never overwritten",
    () =>
      Effect.gen(function* () {
        const h = yield* makeHarness();
        writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
        h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
        yield* h.act("share");
        yield* h.aiStarts;
        writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
        yield* h.aiEnds;
        h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nFIVE\n" }, "Louder ending");
        assert.equal((yield* h.act("confirm"))._tag, "Fitting");
        assert.equal(h.shared("app.js"), "his\ntwo\nthree\nfour\nFIVE");
        yield* h.aiStarts;
        yield* h.aiEnds;
        assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
        assert.equal(h.shared("app.js"), "both\ntwo\nthree\nfour\nFIVE");
      }),
  );

  it.effect("stop goes back to this chat's own version", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "wrong\n");
      yield* h.aiEnds;
      assert.deepEqual(yield* h.act("stop"), { _tag: "Unshared", files: 1 });
      assert.equal(h.mine("app.js"), "mine\ntwo\nthree\nfour\nfive\n");
      assert.equal(h.shared("app.js"), "his\ntwo\nthree\nfour\nfive");
    }),
  );

  it.effect("an AI that saved the combined version itself changes nothing for the person", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
      commitAll(h.copy, "combined");
      yield* h.aiEnds;
      assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
      assert.equal(h.shared("app.js"), "both\ntwo\nthree\nfour\nfive");
    }),
  );

  it.effect("a fit that was cut off, or that lost the change, is never shared", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
      yield* h.act("share");
      yield* h.aiStarts;
      yield* h.aiIsCutOff;
      assert.deepEqual(yield* h.look(), {
        _tag: "QuickLook",
        others: ["Yassin"],
        finished: false,
      });
      assert.include(yield* h.refused("confirm"), "stopped before it was done");
      yield* h.aiStarts;
      yield* h.aiEnds;
      assert.include(yield* h.refused("confirm"), "your change is missing");
      assert.deepEqual(yield* h.act("stop"), { _tag: "Unshared", files: 1 });
      assert.equal(h.mine("app.js"), "mine\ntwo\nthree\nfour\nfive\n");
    }),
  );

  it.effect("stop also works after the AI saved the combined version itself", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "notes.js", "notes\n");
      h.yassinShares({ "download.js": "download\n" }, "Add a Download button");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "extra.js", "extra\n");
      commitAll(h.copy, "combined");
      yield* h.aiEnds;
      assert.deepEqual(yield* h.act("stop"), { _tag: "Unshared", files: 1 });
      assert.deepEqual(
        NodeFS.readdirSync(h.copy).filter((name) => name.endsWith(".js")),
        ["app.js", "notes.js"],
      );
    }),
  );

  it.effect("offers nothing while the AI works, or to a chat in the project's own folder", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "pin.js", "pin\n");
      yield* h.aiStarts;
      assert.deepEqual(yield* h.look(), { _tag: "Nothing" });
      assert.include(yield* h.refused("share"), "still working");
      assert.deepEqual(yield* h.look(IN_PROJECT_FOLDER), { _tag: "Nothing" });
    }),
  );

  it.effect(
    "a request starts from what others shared, but only while nothing here is unshared",
    () =>
      Effect.gen(function* () {
        const h = yield* makeHarness();
        h.yassinShares({ "sort.js": "sort\n" }, "Add sorting");
        yield* takeLatestBeforeTurn(CHAT);
        assert.equal(h.mine("sort.js"), "sort\n");
        assert.deepEqual(yield* h.look(), { _tag: "Nothing" });

        writeFile(h.copy, "pin.js", "pin\n");
        h.yassinShares({ "sort.js": "sort better\n" }, "Better sorting");
        yield* takeLatestBeforeTurn(CHAT);
        assert.equal(h.mine("sort.js"), "sort\n");
        assert.equal(h.mine("pin.js"), "pin\n");
      }),
  );

  it.effect("a change the project already has is done, and the chat keeps getting the newest", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "pin.js", "pin\n");
      h.yassinShares({ "pin.js": "pin\n" }, "Add the same pin");
      assert.deepEqual(yield* h.act("share"), { _tag: "Nothing" });
      assert.deepEqual(yield* h.asked, []);
      h.yassinShares({ "sort.js": "sort\n" }, "Add sorting");
      yield* takeLatestBeforeTurn(CHAT);
      assert.equal(h.mine("sort.js"), "sort\n");
      assert.deepEqual(yield* h.look(), { _tag: "Nothing" });
    }),
  );

  it.effect("undo refuses once someone shared on top", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "pin.js", "pin\n");
      yield* h.act("share");
      h.shared("pin.js");
      const yassin = NodePath.join(originRoot, "yassin");
      git(yassin, "merge", "--quiet", "--ff-only", "origin/main");
      h.yassinShares({ "sort.js": "sort\n" }, "Add sorting");
      assert.include(yield* h.refused("undo"), "Someone shared after you");
      assert.equal(h.shared("pin.js"), "pin");
    }),
  );

  it.effect("a combined version that lost what only a friend changed is never shared", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      const his = { "app.js": "his\ntwo\nthree\nfour\nfive\n", "download.js": "download\n" };
      h.yassinShares(his, "Add a Download button");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      NodeFS.rmSync(NodePath.join(h.copy, "download.js"));
      yield* h.aiEnds;
      assert.include(yield* h.refused("confirm"), "download.js is missing");
      assert.equal(h.shared("download.js"), "download");

      writeFile(h.copy, "download.js", "download\n");
      // Both changed app.js and only mine is left: said, but the person's to decide.
      assert.deepEqual(yield* h.look(), {
        _tag: "QuickLook",
        others: ["Yassin"],
        finished: true,
        replaced: ["app.js"],
      });
      assert.deepEqual(yield* h.act("confirm"), { _tag: "Shared" });
      assert.equal(h.shared("download.js"), "download");
    }),
  );

  it.effect("Cancel stops the AI first, then puts this chat's version back", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "half\n");
      assert.deepEqual(yield* h.act("stop"), { _tag: "Unshared", files: 1 });
      assert.equal(h.mine("app.js"), "mine\ntwo\nthree\nfour\nfive\n");
    }),
  );

  it.effect("when sharing the combined version fails, going back is still possible", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      h.yassinShares({ "app.js": "his\ntwo\nthree\nfour\nfive\n" }, "Add sorting");
      yield* h.act("share");
      yield* h.aiStarts;
      writeFile(h.copy, "app.js", "both\ntwo\nthree\nfour\nfive\n");
      writeFile(h.copy, ".env", "KEY=1\n");
      yield* h.aiEnds;
      assert.include(yield* h.refused("confirm"), "passwords or keys");
      assert.equal((yield* h.look())._tag, "QuickLook");
      assert.deepEqual(yield* h.act("stop"), { _tag: "Unshared", files: 1 });
      assert.equal(h.mine("app.js"), "mine\ntwo\nthree\nfour\nfive\n");
    }),
  );

  it.effect("finds a shared project called master in a folder that was not cloned", () =>
    Effect.gen(function* () {
      const h = yield* makeHarness();
      git(h.root, "push", "--quiet", "origin", "main:master");
      git(NodePath.join(originRoot, "origin.git"), "symbolic-ref", "HEAD", "refs/heads/master");
      git(h.root, "push", "--quiet", "origin", ":main");
      git(h.root, "fetch", "--quiet", "--prune", "origin");
      writeFile(h.copy, "app.js", "mine\ntwo\nthree\nfour\nfive\n");
      assert.deepEqual(yield* h.look(), { _tag: "Unshared", files: 1 });
      assert.deepEqual(yield* h.act("share"), { _tag: "Shared" });
    }),
  );
});
