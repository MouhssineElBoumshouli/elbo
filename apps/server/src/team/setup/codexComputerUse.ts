// oxlint-disable effecttsgo/node-builtin-import -- Reads the user's Codex config.toml once per launch.
// team-layer: The Codex desktop app writes a node_repl setting that sends Computer Use through a
// named pipe only that app hosts. Codex started by Elbo shares ~/.codex/config.toml, so while the
// desktop app is closed every Computer Use call fails with "native pipe is unavailable". With the
// pipe turned off, @oai/sky starts its own helper through CODEX_CLI_PATH, which works either way.
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as Effect from "effect/Effect";
import { parse } from "smol-toml";

export const OWN_HELPER_ARGS: ReadonlyArray<string> = [
  "-c",
  'mcp_servers.node_repl.env.SKY_CUA_NATIVE_PIPE="0"',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Extra app-server args for a Codex config, or none when Computer Use needs no help. */
export function computerUseArgs(configText: string): ReadonlyArray<string> {
  let config: unknown;
  try {
    config = parse(configText);
  } catch {
    return [];
  }
  const servers = isRecord(config) ? config.mcp_servers : undefined;
  const repl = isRecord(servers) ? servers.node_repl : undefined;
  const env = isRecord(repl) ? repl.env : undefined;
  // Without CODEX_CLI_PATH the helper can't find Codex, so the pipe stays the only route.
  return isRecord(env) && env.SKY_CUA_NATIVE_PIPE === "1" && typeof env.CODEX_CLI_PATH === "string"
    ? OWN_HELPER_ARGS
    : [];
}

export const codexComputerUseArgs = Effect.fn("codexComputerUseArgs")(function* (input: {
  readonly homePath?: string | undefined;
  readonly environment?: NodeJS.ProcessEnv | undefined;
}) {
  if (!(yield* HostProcess.isWindows)) return [];
  const home = yield* HostProcess.HomeDirectory;
  const codexHome =
    input.environment?.CODEX_HOME ||
    (input.homePath ? expandHomePath(input.homePath, home) : NodePath.join(home, ".codex"));
  return yield* Effect.tryPromise({
    try: () => NodeFSP.readFile(NodePath.join(codexHome, "config.toml"), "utf8"),
    catch: () => "unreadable" as const,
  }).pipe(
    Effect.map(computerUseArgs),
    Effect.orElseSucceed((): ReadonlyArray<string> => []),
  );
});
