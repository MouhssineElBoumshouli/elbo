/**
 * Holds a command that would close a program its chat did not start (`programCheck.ts` says how).
 *
 * An agent that tidied up after itself once closed the person's own app, which listened on the
 * same port. Claude's PreToolUse hook is the only place an adapter can hold a command in every
 * permission mode, so other providers have the written rule alone (`checkWorkInstructions.ts`).
 *
 * @module ProgramGuard
 */
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { AGENT_THREAD_ENV } from "../../preview/PortScanner.ts";
import { queryWindowsProcessEnvironments } from "../../process/windowsProcessEnvironment.ts";
import { readWindowsProcessTableNative } from "../../process/windowsProcessTable.ts";
import { queryWindowsTcpListeners } from "../../process/windowsTcpListeners.ts";
import * as ProcessRunner from "../../processRunner.ts";
import { installProgramCheck, type ProgramCheck } from "./programCheck.ts";
import { type Program, readStopTargets, strangersReason } from "./stopCommand.ts";

/** A lookup that hangs must not hold the agent's command for long; it counts as unclear. */
const LOOKUP_TIMEOUT = "5 seconds";

class ProcessTableError extends Schema.TaggedError<ProcessTableError>()("ProcessTableError", {}) {}
type LookupError = ProcessRunner.ProcessRunError | ProcessTableError;

interface Lookup {
  readonly pidsOnPort: (port: number) => Effect.Effect<ReadonlyArray<number>, LookupError>;
  readonly pidsNamed: (name: string) => Effect.Effect<ReadonlyArray<number>, LookupError>;
  /** Leaves out what is no longer running. */
  readonly programs: (
    pids: ReadonlyArray<number>,
  ) => Effect.Effect<ReadonlyArray<Program>, LookupError>;
}

const imageName = (name: string) => name.toLowerCase().replace(/\.exe$/, "");

const windowsLookup = Effect.gen(function* () {
  const runner = yield* ProcessRunner.ProcessRunner;
  const environment = yield* HostProcess.Environment;
  const table = readWindowsProcessTableNative().pipe(
    Effect.filterOrFail(Predicate.isNotNull, () => new ProcessTableError()),
  );
  return {
    pidsOnPort: (port) =>
      queryWindowsTcpListeners(runner, "netstat.exe").pipe(
        Effect.map((listeners) =>
          (listeners ?? []).flatMap((one) =>
            one.port === port && one.pid !== null ? [one.pid] : [],
          ),
        ),
      ),
    pidsNamed: (name) => {
      const pattern = imageName(name).split("*");
      const matches = (candidate: string) =>
        pattern.length === 1
          ? candidate === pattern[0]
          : pattern.every((part) => candidate.includes(part));
      return Effect.map(table, (entries) =>
        entries.filter((entry) => matches(imageName(entry.name))).map(({ pid }) => pid),
      );
    },
    programs: Effect.fn("ProgramGuard.windowsPrograms")(function* (pids: ReadonlyArray<number>) {
      const running = (yield* table).filter(({ pid }) => pids.includes(pid));
      const owners = yield* queryWindowsProcessEnvironments(
        runner,
        environment,
        running.map(({ pid }) => pid),
        AGENT_THREAD_ENV,
      );
      return running.map(({ pid, name }) => ({
        pid,
        name,
        threadId: owners?.get(pid)?.value ?? null,
      }));
    }),
  } satisfies Lookup;
});

const posixLookup = Effect.gen(function* () {
  const runner = yield* ProcessRunner.ProcessRunner;
  const fs = yield* FileSystem.FileSystem;
  const platform = yield* HostProcess.Platform;
  // `lsof` and `pgrep` exit with 1 when nothing matches.
  const pidsFrom = (command: string, args: ReadonlyArray<string>) =>
    runner
      .run({ command, args, timeout: LOOKUP_TIMEOUT })
      .pipe(Effect.map(({ stdout }) => (stdout.match(/^\d+$/gm) ?? []).map(Number)));
  const ps = (pid: number, columns: ReadonlyArray<string>) =>
    runner
      .run({ command: "ps", args: [...columns, "-p", String(pid)], timeout: LOOKUP_TIMEOUT })
      .pipe(Effect.map(({ stdout }) => stdout.trim()));
  const environmentOf = (pid: number) =>
    platform === "linux"
      ? fs.readFileString(`/proc/${pid}/environ`).pipe(Effect.orElseSucceed(() => ""))
      : ps(pid, ["-E", "-ww", "-o", "command="]);
  return {
    pidsOnPort: (port) => pidsFrom("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]),
    pidsNamed: (name) => pidsFrom("pgrep", ["-f", "--", name]),
    programs: (pids) =>
      Effect.forEach(pids, (pid) =>
        Effect.gen(function* () {
          const name = yield* ps(pid, ["-o", "comm="]);
          if (name === "") return [];
          const environment = yield* environmentOf(pid);
          const owner = new RegExp(`(?:^|[\\0\\s])${AGENT_THREAD_ENV}=([^\\0\\s]+)`).exec(
            environment,
          );
          return [{ pid, name: name.split("/").at(-1)!, threadId: owner?.[1] ?? null }];
        }),
      ).pipe(Effect.map((found) => found.flat())),
  } satisfies Lookup;
});

export const make = Effect.gen(function* () {
  const platform = yield* HostProcess.Platform;
  const lookup: Lookup = yield* platform === "win32" ? windowsLookup : posixLookup;

  const check: ProgramCheck = (threadId, command) =>
    Effect.gen(function* () {
      const targets = readStopTargets(command);
      if (targets === undefined) return undefined;
      const looked = yield* Effect.all([
        Effect.forEach(targets.ports, lookup.pidsOnPort),
        Effect.forEach(targets.names, lookup.pidsNamed),
      ]);
      const pids = [...new Set([...targets.pids, ...looked.flat(2)])];
      const programs = pids.length === 0 ? [] : yield* lookup.programs(pids);
      return strangersReason(programs, threadId, targets.unclear);
    }).pipe(
      Effect.timeout(LOOKUP_TIMEOUT),
      Effect.catchCause(() => Effect.succeed(strangersReason([], threadId, true))),
    );

  yield* Effect.acquireRelease(
    Effect.sync(() => installProgramCheck(check)),
    (uninstall) => Effect.sync(uninstall),
  );
  return { check };
});

export const layer = Layer.effectDiscard(make);
