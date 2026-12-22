import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as ServerConfig from "../../config.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import * as TeamGitHub from "./TeamGitHub.ts";

const refusing = TeamGitHub.layer.pipe(
  Layer.provide(
    Layer.mock(VcsProcess.VcsProcess)({
      run: () =>
        Effect.succeed({
          exitCode: ChildProcessSpawner.ExitCode(1),
          stdout: "",
          stderr: "GraphQL: Name already exists on this account (createRepository)\n",
          stdoutTruncated: false,
          stderrTruncated: false,
        }),
    }),
  ),
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-team-github-" })),
  Layer.provide(NodeServices.layer),
);

it.effect("passes on why GitHub refused", () =>
  Effect.gen(function* () {
    const github = yield* TeamGitHub.TeamGitHub;
    const error = yield* Effect.flip(github.createPrivateRepo({ name: "app", root: "/tmp" }));
    assert.include(error.message, "Name already exists on this account");
  }).pipe(Effect.provide(refusing)),
);
