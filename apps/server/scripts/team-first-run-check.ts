/**
 * team-layer: the Windows first-run proof (team/FINISH_LINE.md, "a new Windows user can install
 * Elbo and get a first chat working"). In ONE process, the way the running app does it:
 *
 *   1. Elbo's own checks find Claude, Codex and Antigravity missing.
 *   2. Each is installed with the vendor command upstream's Welcome page runs (Antigravity: its
 *      managed install).
 *   3. Elbo re-reads the Windows PATH (no restart) and checks again: each must be installed and
 *      signed out.
 *
 * Prints one JSON report and exits non-zero when a check fails. Run by .github/workflows/
 * team-first-run.yml on a clean windows-latest machine:
 *
 *   node apps/server/scripts/team-first-run-check.ts
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { ClaudeSettings, CodexSettings } from "@t3tools/contracts/settings";
import { vendorCliInstallCommand } from "@t3tools/shared/vendorCliInstall";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { makeAntigravityInstallation } from "../src/provider/AntigravityInstallation.ts";
import { checkClaudeProviderStatus } from "../src/provider/ClaudeProvider.ts";
import { checkCodexProviderStatus } from "../src/provider/CodexProvider.ts";
import * as ModelManifest from "../src/provider/ModelManifest.ts";
import { refreshWindowsPath } from "../src/team/setup/windowsPath.ts";

interface Seen {
  readonly installed: boolean;
  readonly auth: string;
  readonly detail: string;
}

const claudeSettings = Schema.decodeSync(ClaudeSettings)({});
const encodeReport = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

class FirstRunCheckFailed extends Schema.TaggedError<FirstRunCheckFailed>()("FirstRunCheckFailed", {
  failures: Schema.Array(Schema.String),
}) {}
const codexSettings = Schema.decodeSync(CodexSettings)({});

/**
 * The environment of an app started from the Start menu. The job's own PowerShell 7 passes its
 * module path on, and Windows PowerShell 5.1 then cannot load Get-FileHash (Claude's installer
 * failed on that); a fresh Windows 11 has only 5.1, with its default module path.
 */
const startMenuEnvironment = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined && entry[0].toLowerCase() !== "psmodulepath",
    ),
  );

/** Runs an Install button's command the way the app's terminal does: in PowerShell. */
const runInstall = Effect.fn("firstRunCheck.runInstall")(
  function* (command: string) {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const child = yield* spawner.spawn(
      ChildProcess.make(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command],
        { forceKillAfter: "5 seconds", env: startMenuEnvironment(), extendEnv: false },
      ),
    );
    const [out, err, code] = yield* Effect.all(
      [
        child.stdout.pipe(Stream.decodeText(), Stream.mkString),
        child.stderr.pipe(Stream.decodeText(), Stream.mkString),
        child.exitCode,
      ],
      { concurrency: "unbounded" },
    );
    return {
      exitCode: Number(code),
      tail: `${out}\n${err}`.trim().split("\n").slice(-8).join("\n"),
    };
  },
  Effect.scoped,
  Effect.timeout(Duration.minutes(15)),
);

const main = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const baseDir = yield* fs.makeTempDirectoryScoped({ prefix: "elbo-first-run-" });
  const antigravity = yield* makeAntigravityInstallation({ baseDir });

  const look = Effect.gen(function* () {
    // What the app does before every provider check (team/setup/windowsPath.ts).
    yield* refreshWindowsPath;
    const claude = yield* checkClaudeProviderStatus(claudeSettings);
    const codex = yield* checkCodexProviderStatus(codexSettings).pipe(
      Effect.catch((error) =>
        Effect.succeed({ installed: false, auth: { status: "unknown" }, message: String(error) }),
      ),
    );
    const agy = yield* antigravity.resolve().pipe(
      Effect.map((found) => ({
        installed: true,
        detail: `${found.source}: ${found.executablePath}`,
      })),
      Effect.orElseSucceed(() => ({ installed: false, detail: "not found" })),
    );
    return {
      claude: {
        installed: claude.installed,
        auth: claude.auth.status,
        detail: claude.message ?? "",
      },
      codex: {
        installed: codex.installed,
        auth: codex.auth.status,
        detail: ("message" in codex ? codex.message : undefined) ?? "",
      },
      // A Google sign-in needs a browser; a fresh install has none, so it is signed out.
      antigravity: {
        installed: agy.installed,
        auth: agy.installed ? "unauthenticated" : "unknown",
        detail: agy.detail,
      },
    } satisfies Record<string, Seen>;
  });

  const before = yield* look;
  const installs: Record<string, unknown> = {};
  for (const driver of ["claudeAgent", "codex"] as const) {
    installs[driver] = yield* runInstall(vendorCliInstallCommand(driver, "windows"));
  }
  yield* antigravity.start;
  const finished = yield* antigravity.changes.pipe(
    Stream.filter(
      (state) =>
        state.phase === "succeeded" || state.phase === "failed" || state.phase === "cancelled",
    ),
    Stream.take(1),
    Stream.runHead,
    Effect.timeout(Duration.minutes(20)),
  );
  installs.antigravity = finished._tag === "Some" ? finished.value.phase : "no result";
  const after = yield* look;

  const failures = [
    ...Object.entries(before)
      .filter(([, seen]) => seen.installed)
      .map(([name]) => `${name} was already installed before the test: the machine is not clean.`),
    ...Object.entries(after)
      .filter(([, seen]) => !seen.installed || seen.auth === "authenticated")
      .map(
        ([name, seen]) =>
          `${name} is not "installed, signed out" after its install: ${JSON.stringify(seen)}`,
      ),
  ];
  yield* Effect.log(yield* encodeReport({ before, installs, after, failures }));
  if (failures.length > 0) return yield* new FirstRunCheckFailed({ failures });
});

const layer = Layer.mergeAll(ModelManifest.layerTest, FetchHttpClient.layer).pipe(
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

Effect.runPromise(main.pipe(Effect.scoped, Effect.provide(layer))).catch(() => {
  process.exitCode = 1;
});
