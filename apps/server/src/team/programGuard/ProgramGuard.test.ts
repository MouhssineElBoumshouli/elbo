import * as NodeServices from "@effect/platform-node/NodeServices";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { describe, expect, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";

import { AGENT_THREAD_ENV } from "../../preview/PortScanner.ts";
import * as ProcessRunner from "../../processRunner.ts";
import * as ProgramGuard from "./ProgramGuard.ts";

const services = ProcessRunner.layer.pipe(Layer.provideMerge(NodeServices.layer));
const chat = ThreadId.make("chat-1");

const sleeper = (env: Record<string, string>) =>
  ChildProcess.make(process.execPath, ["-e", "console.log(1); setTimeout(() => {}, 30_000)"], {
    env: { ...env, PATH: process.env.PATH },
    extendEnv: false,
  });

describe("ProgramGuard", () => {
  it.live("lets a chat stop its own program and asks before any other", () =>
    Effect.gen(function* () {
      // Windows starts and names processes its own way; the rig covers it.
      if ((yield* HostProcess.Platform) === "win32") return;
      const { check } = yield* ProgramGuard.make;
      const own = yield* sleeper({ [AGENT_THREAD_ENV]: chat });
      const stranger = yield* sleeper({});
      // Once it printed, its environment is the one it was given.
      yield* Effect.forEach([own, stranger], ({ stdout }) => Stream.runHead(stdout));
      expect(yield* check(chat, `kill ${own.pid}`)).toBeUndefined();
      expect(yield* check(chat, `kill ${stranger.pid}`)).toContain("did not start");
      expect(yield* check(chat, `kill ${own.pid} ${stranger.pid}`)).toContain("did not start");
      expect(yield* check(ThreadId.make("chat-2"), `kill ${own.pid}`)).toContain("did not start");
      expect(yield* check(chat, "npm test")).toBeUndefined();
    }).pipe(Effect.scoped, Effect.provide(services)),
  );
});
