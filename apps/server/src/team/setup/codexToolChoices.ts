// team-layer: Codex tools (MCP servers) the user chose "Don't use in this app" for. TeamSetup loads
// the choices at startup and on each change; codexAppServerArgs reads them when it starts a Codex
// app-server, so a choice applies to Codex sessions started after it.
let offInApp: ReadonlyArray<string> = [];

export function setCodexToolsOffInApp(names: ReadonlyArray<string>): void {
  offInApp = [...new Set(names)].sort();
}

export const codexToolsOffInApp = (): ReadonlyArray<string> => offInApp;

/** `mcp_servers={}` merges into the user's config; quoted keys keep dotted names whole. */
export function codexToolsOffArgs(): ReadonlyArray<string> {
  if (offInApp.length === 0) return [];
  const table = offInApp.map((name) => `${JSON.stringify(name)}={enabled=false}`).join(",");
  return ["-c", `mcp_servers={${table}}`];
}
