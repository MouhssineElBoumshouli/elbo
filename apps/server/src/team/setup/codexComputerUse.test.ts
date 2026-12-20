import { describe, expect, it } from "@effect/vitest";

import { OWN_HELPER_ARGS, computerUseArgs } from "./codexComputerUse.ts";

const desktopAppConfig = `
[mcp_servers.node_repl]
command = 'C:\\Codex\\node_repl.exe'

[mcp_servers.node_repl.env]
SKY_CUA_NATIVE_PIPE = "1"
SKY_CUA_NATIVE_PIPE_DIRECTORY = '\\\\.\\pipe\\codex-computer-use-1'
CODEX_CLI_PATH = 'C:\\Codex\\codex.exe'
`;

describe("computerUseArgs", () => {
  it("turns off the desktop app's pipe so Codex starts its own helper", () => {
    expect(computerUseArgs(desktopAppConfig)).toEqual(OWN_HELPER_ARGS);
  });

  it("leaves Codex alone without the pipe setting", () => {
    expect(computerUseArgs(desktopAppConfig.replace('"1"', '"0"'))).toEqual([]);
    expect(computerUseArgs("model = 'x'\n")).toEqual([]);
  });

  it("keeps the pipe when the helper could not find Codex", () => {
    expect(computerUseArgs(desktopAppConfig.replace(/CODEX_CLI_PATH.*\n/u, ""))).toEqual([]);
  });

  it("ignores a config it cannot read", () => {
    expect(computerUseArgs("[[[")).toEqual([]);
  });
});
