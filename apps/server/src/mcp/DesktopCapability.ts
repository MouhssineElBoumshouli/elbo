// oxlint-disable effecttsgo/node-builtin-import -- Inspects host Codex CUA paths using win32/posix path rules.
import * as NodeFSP from "node:fs/promises";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as NodePath from "node:path";
import type { OrchestratorMcpCapabilitiesResult } from "@t3tools/contracts/orchestratorMcp";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import * as Effect from "effect/Effect";
import { parse } from "smol-toml";

type Providers = ReadonlyArray<{
  readonly driverKind: string;
  readonly providerInstanceId: ProviderInstanceId;
  readonly canRunChildTask: boolean;
  readonly enabled?: boolean;
}>;
interface Input {
  readonly providers: Providers;
  readonly platform: string;
  readonly homeDir: string;
  readonly localAppData?: string;
  readonly wsl?: boolean;
  readonly runtimeMode: RuntimeMode;
  readonly fs: {
    readFile(path: string, encoding: "utf8"): Promise<string>;
    readdir(path: string): Promise<string[]>;
    stat(path: string): Promise<{ isFile(): boolean }>;
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const enabled = (entry: unknown) =>
  entry !== false && !(isRecord(entry) && entry.enabled === false);
const mentions = (value: unknown, marker: RegExp): boolean =>
  typeof value === "string"
    ? marker.test(value)
    : Array.isArray(value)
      ? value.some((item) => mentions(item, marker))
      : isRecord(value) && Object.values(value).some((item) => mentions(item, marker));

// Only real Computer Use entries count: paths like [projects."/x/computer-use-demo"] must not.
function configured(config: unknown, marker: RegExp): boolean {
  if (!isRecord(config)) return false;
  if (isRecord(config.features) && config.features.computer_use === true) return true;
  return [config.mcp_servers, config.plugins].some(
    (section) =>
      isRecord(section) &&
      Object.entries(section).some(
        ([name, entry]) => enabled(entry) && (marker.test(name) || mentions(entry, marker)),
      ),
  );
}

async function detect(input: Input) {
  const windows = input.platform === "win32";
  const path = windows ? NodePath.win32 : NodePath.posix;
  const config = await input.fs
    .readFile(path.join(input.homeDir, ".codex", "config.toml"), "utf8")
    .then((text) =>
      configured(parse(text), windows ? /codex-computer-use|@oai\/sky/i : /computer-use/i),
    )
    .catch(() => false);
  if (config || !windows) return config;
  const root = path.join(
    input.localAppData || path.join(input.homeDir, "AppData", "Local"),
    "OpenAI",
    "Codex",
    "runtimes",
    "cua_node",
  );
  const versions = await input.fs.readdir(root).catch(() => []);
  for (const version of ["", ...versions]) {
    const binary = path.join(root, version, "bin", "node_repl.exe");
    if (
      await input.fs
        .stat(binary)
        .then((stat) => stat.isFile())
        .catch(() => false)
    )
      return true;
  }
  return false;
}

export const resolveDesktopCapability = Effect.fn("resolveDesktopCapability")(function* (
  input: Input,
) {
  const requiresConsent = input.runtimeMode !== "full-access";
  type DesktopCapabilityResult = NonNullable<OrchestratorMcpCapabilitiesResult["desktop"]>;
  const unavailable = (reason: string): DesktopCapabilityResult => ({
    available: false,
    reason,
    requiresConsent,
  });
  const provider = input.providers.find(
    (p) => p.driverKind === "codex" && p.enabled !== false && p.canRunChildTask,
  );
  if (!provider)
    return unavailable("Enable a local Codex provider that can run child tasks in this project.");
  if (input.platform === "linux" && input.wsl)
    return unavailable("Desktop computer use runs on the Windows host, not inside WSL.");
  if (input.platform !== "win32" && input.platform !== "darwin")
    return unavailable("Use a Windows or macOS host for Codex Computer Use.");
  const detected = yield* Effect.tryPromise({
    try: () => detect(input),
    catch: () => false as const,
  }).pipe(Effect.orElseSucceed(() => false));
  if (!detected) return unavailable("Install or enable Codex Computer Use on this host.");
  return {
    available: true,
    providerInstanceId: provider.providerInstanceId,
    reason: "Detected local Codex Computer Use configuration or runtime.",
    requiresConsent,
  } satisfies DesktopCapabilityResult;
});

export const discoverDesktopCapability = Effect.fn("discoverDesktopCapability")(function* (
  providers: Providers,
  runtimeMode: RuntimeMode,
) {
  const { LOCALAPPDATA: localAppData, WSL_DISTRO_NAME: wslDistro } = yield* HostProcess.Environment;
  return yield* resolveDesktopCapability({
    providers,
    runtimeMode,
    platform: yield* HostProcess.Platform,
    homeDir: yield* HostProcess.HomeDirectory,
    fs: NodeFSP,
    ...(localAppData ? { localAppData } : {}),
    ...(wslDistro ? { wsl: true } : {}),
  });
});
