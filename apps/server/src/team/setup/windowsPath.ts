// team-layer: on Windows, a program installed while Elbo runs must be found without a restart
// (team/FINISH_LINE.md, first run). Installers change the user PATH in the registry, which a
// running process never sees, and Claude's native installer changes no PATH at all. So before each
// provider check Elbo re-reads both PATHs from the registry and adds the documented folders.
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

/**
 * Where the official installers put their program on Windows:
 * - Claude Code: `%USERPROFILE%\.local\bin\claude.exe`, PATH left unchanged
 *   (https://code.claude.com/docs/en/troubleshoot-install).
 * - Codex: `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`, user PATH only
 *   (https://releases.openai.com/codex/install.ps1, `$defaultVisibleBinDir`).
 * Antigravity is Elbo's managed install, which AntigravityInstallation resolves itself.
 */
export function windowsAgentFolders(env: {
  readonly USERPROFILE?: string | undefined;
  readonly LOCALAPPDATA?: string | undefined;
}): ReadonlyArray<string> {
  return [
    ...(env.USERPROFILE ? [`${env.USERPROFILE}\\.local\\bin`] : []),
    ...(env.LOCALAPPDATA ? [`${env.LOCALAPPDATA}\\Programs\\OpenAI\\Codex\\bin`] : []),
  ];
}

/** The `Path` value from `reg query <key> /v Path`; null when it is not there. */
export function parseRegQueryPath(stdout: string): string | null {
  const line = stdout
    .split(/\r?\n/u)
    .find((entry) => /^\s*Path\s+REG_(?:EXPAND_)?SZ\s+/iu.test(entry));
  return line?.replace(/^\s*Path\s+REG_(?:EXPAND_)?SZ\s+/iu, "").trim() ?? null;
}

/** `%USERPROFILE%\bin` with this process's values; an unknown name stays as it is. */
export function expandWindowsVariables(
  value: string,
  env: Readonly<Record<string, string | undefined>>,
): string {
  const lower = new Map(Object.entries(env).map(([key, entry]) => [key.toLowerCase(), entry]));
  return value.replace(
    /%([^%]+)%/gu,
    (whole, name: string) => lower.get(name.toLowerCase()) ?? whole,
  );
}

/**
 * The process PATH with what is new appended: the user PATH, the system PATH, then the agents'
 * folders. Entries already there keep their place, compared without case or a trailing slash.
 */
export function mergeWindowsPath(input: {
  readonly current: string;
  readonly user: string | null;
  readonly system: string | null;
  readonly folders: ReadonlyArray<string>;
}): string {
  const key = (entry: string) =>
    entry
      .trim()
      .replace(/[\\/]+$/u, "")
      .toLowerCase();
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const entry of [
    ...input.current.split(";"),
    ...(input.user ?? "").split(";"),
    ...(input.system ?? "").split(";"),
    ...input.folders,
  ]) {
    const trimmed = entry.trim();
    if (trimmed === "" || seen.has(key(trimmed))) continue;
    seen.add(key(trimmed));
    merged.push(trimmed);
  }
  return merged.join(";");
}

const USER_KEY = "HKCU\\Environment";
const SYSTEM_KEY = "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment";

/** Reads one registry PATH as UTF-8 so non-ASCII Windows usernames are preserved; null when absent. */
const readRegistryPath = Effect.fn("TeamSetup.readRegistryPath")(
  function* (key: string) {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    // `cmd /d /c chcp 65001 >nul && reg query ...` switches console output to UTF-8 before reg.exe writes.
    const child = yield* spawner.spawn(
      ChildProcess.make("cmd.exe", ["/d", "/c", `chcp 65001 >nul && reg query "${key}" /v Path`], {
        forceKillAfter: "1 second",
      }),
    );
    const [stdout] = yield* Effect.all(
      [child.stdout.pipe(Stream.decodeText(), Stream.mkString), child.exitCode],
      { concurrency: "unbounded" },
    );
    return parseRegQueryPath(stdout);
  },
  Effect.scoped,
  Effect.timeoutOption(Duration.seconds(5)),
  Effect.map((found) => (found._tag === "Some" ? found.value : null)),
  Effect.orElseSucceed(() => null),
);

/**
 * Re-reads the Windows PATH into this process, so a provider check finds what was installed
 * since Elbo started. Does nothing elsewhere; never fails.
 */
export const refreshWindowsPath = Effect.gen(function* () {
  if ((yield* HostProcess.Platform) !== "win32") return;
  // The process's own environment object: spawns read PATH from it.
  const env = yield* HostProcess.Environment;
  const expand = (value: string | null) =>
    value === null ? null : expandWindowsVariables(value, env);
  env.PATH = mergeWindowsPath({
    current: env.PATH ?? "",
    user: expand(yield* readRegistryPath(USER_KEY)),
    system: expand(yield* readRegistryPath(SYSTEM_KEY)),
    folders: windowsAgentFolders(env),
  });
}).pipe(Effect.withSpan("TeamSetup.refreshWindowsPath"));
