import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { TeamSetupFacts } from "@t3tools/contracts/teamSetup";
import { describe, expect, it } from "vite-plus/test";

import { buildTeamSetupRows, hasReadyAgent, teamShellCommand } from "./teamSetupRows.ts";

function provider(driver: string, overrides: Partial<ServerProvider> = {}): ServerProvider {
  return {
    instanceId: ProviderInstanceId.make(driver.toLowerCase()),
    driver: ProviderDriverKind.make(driver),
    enabled: true,
    installed: true,
    version: "1.0.0",
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt: "2026-11-20T00:00:00.000Z",
    models: [],
    slashCommands: [],
    skills: [],
    ...overrides,
  };
}

const CLAUDE_EXE = "C:\\Users\\Mouhssine\\.local\\bin\\claude.exe";

function windowsFacts(overrides: Partial<TeamSetupFacts> = {}): TeamSetupFacts {
  return {
    platform: "windows",
    executables: [
      { instanceId: ProviderInstanceId.make("claudeagent"), path: CLAUDE_EXE },
      {
        instanceId: ProviderInstanceId.make("codex"),
        path: "C:\\Users\\Mouhssine\\AppData\\Roaming\\npm\\codex.cmd",
      },
    ],
    git: { path: "C:\\Program Files\\Git\\cmd\\git.exe", onPath: true },
    gh: { path: "C:\\Program Files\\GitHub CLI\\gh.exe", onPath: true, signedIn: true },
    wsl: null,
    codexTools: [],
    homeRepository: null,
    ...overrides,
  };
}

const row = (rows: ReturnType<typeof buildTeamSetupRows>, id: string) =>
  rows.find((entry) => entry.id === id);

describe("buildTeamSetupRows", () => {
  it("always lists Claude, Codex and Antigravity, each with one step to fix it", () => {
    const rows = buildTeamSetupRows(
      [
        provider("claudeAgent", { installed: false, status: "error", auth: { status: "unknown" } }),
        provider("codex", { status: "error", auth: { status: "unauthenticated" } }),
        // Antigravity is off until set up, and a new computer does not have it.
        provider("antigravity", { enabled: false, installed: false, status: "disabled" }),
      ],
      windowsFacts(),
    );
    expect(
      rows
        .filter((entry) => entry.group === "agent")
        .map((entry) => [entry.name, entry.actions.map((action) => action.kind)]),
    ).toEqual([
      ["Claude", ["setUp"]],
      ["Codex", ["setUp"]],
      ["Antigravity (Google)", ["setUp"]],
    ]);
    expect(row(rows, "provider:antigravity")?.message).toBe(
      "Antigravity (Google) is not set up on this computer. Elbo installs it for you.",
    );
    const signedOut = buildTeamSetupRows(
      [provider("antigravity", { status: "error", auth: { status: "unauthenticated" } })],
      windowsFacts(),
    );
    expect(row(signedOut, "provider:antigravity")?.actions).toEqual([
      { kind: "setUp", label: "Sign in" },
    ]);
    // Right after its install, Claude cannot tell whether it is signed in.
    const fresh = buildTeamSetupRows(
      [provider("claudeAgent", { status: "warning", auth: { status: "unknown" } })],
      windowsFacts(),
    );
    expect(row(fresh, "provider:claudeagent")?.actions.map((action) => action.kind)).toEqual([
      "setUp",
    ]);
  });

  it("says an expired Claude sign-in plainly", () => {
    const rows = buildTeamSetupRows(
      [
        provider("claudeAgent", { status: "error", auth: { status: "unauthenticated" } }),
        provider("codex"),
      ],
      windowsFacts(),
    );

    expect(row(rows, "provider:claudeagent")).toMatchObject({
      state: "needsAction",
      message: "Claude is signed out on this computer. Sign in again to use Claude here.",
      actions: [{ kind: "setUp", label: "Sign in" }],
    });
    expect(row(rows, "provider:codex")).toMatchObject({
      state: "ready",
      message: "Codex is ready.",
    });
    expect(hasReadyAgent(rows)).toBe(true);
  });

  it("offers the copy in WSL next to installing on Windows", () => {
    const rows = buildTeamSetupRows(
      [provider("claudeAgent", { installed: false, status: "error", auth: { status: "unknown" } })],
      windowsFacts({ wsl: { distro: "Ubuntu", claude: true, codex: true } }),
    );

    expect(row(rows, "provider:claudeagent")).toMatchObject({
      message: "Claude is not installed on this computer.",
      note: "Claude is also installed in Ubuntu (WSL), with its own sign-in. Set it up on Windows here, or use the one in Ubuntu.",
      actions: [
        { kind: "setUp", label: "Install" },
        { kind: "useWsl", label: "Use the one in Ubuntu" },
      ],
    });
    expect(hasReadyAgent(rows)).toBe(false);
  });

  it("offers no terminal action for invalid tool names", () => {
    for (const name of ["two words", "-option", "line\nbreak", "a;b"]) {
      const rows = buildTeamSetupRows(
        [provider("codex")],
        windowsFacts({
          codexTools: [{ name, authStatus: "not_logged_in", offInApp: false }],
        }),
      );
      expect(rows.find((row) => row.group === "agentTool")?.actions).toEqual([
        { kind: "dontUse", label: "Don't use in this app" },
      ]);
    }
  });

  it("names a Codex tool that needs sign-in, with a way out and a way back", () => {
    const codex = provider("codex");
    const signIn = buildTeamSetupRows(
      [codex],
      windowsFacts({
        codexTools: [
          { name: "notion", authStatus: "not_logged_in", offInApp: false },
          { name: "stitch", authStatus: "unsupported", offInApp: false },
        ],
      }),
    );
    expect(signIn.filter((entry) => entry.group === "agentTool")).toMatchObject([
      {
        message: "Codex tool “notion” needs sign-in.",
        actions: [
          {
            kind: "signIn",
            command: "& 'C:\\Users\\Mouhssine\\AppData\\Roaming\\npm\\codex.cmd' mcp login notion",
          },
          { kind: "dontUse", label: "Don't use in this app" },
        ],
      },
    ]);

    const off = buildTeamSetupRows(
      [codex],
      windowsFacts({
        codexTools: [{ name: "notion", authStatus: "not_logged_in", offInApp: true }],
      }),
    );
    expect(row(off, "codex-tool:notion")).toMatchObject({
      state: "off",
      actions: [{ kind: "useAgain", label: "Use again" }],
      codexTool: "notion",
    });
  });

  it("checks Git and the GitHub CLI with an install or sign-in button", () => {
    const rows = buildTeamSetupRows(
      [],
      windowsFacts({
        git: { path: null, onPath: false },
        gh: { path: "C:\\Program Files\\GitHub CLI\\gh.exe", onPath: false, signedIn: false },
      }),
    );
    expect(row(rows, "git")).toMatchObject({
      state: "needsAction",
      actions: [
        { kind: "install", command: expect.stringContaining("winget install --id Git.Git") },
      ],
    });
    expect(row(rows, "gh")).toMatchObject({
      message: "GitHub CLI is signed out.",
      actions: [
        {
          kind: "signIn",
          command:
            "& 'C:\\Program Files\\GitHub CLI\\gh.exe' auth login --hostname github.com --git-protocol https --web",
        },
      ],
    });
  });

  it("offers one more account per AI on its last ready row, and names each account", () => {
    const rows = buildTeamSetupRows(
      [
        provider("codex", { auth: { status: "authenticated", email: "me@school.edu" } }),
        provider("codex", {
          instanceId: ProviderInstanceId.make("codex_2"),
          displayName: "Codex account 2",
          auth: { status: "unauthenticated" },
        }),
        provider("claudeAgent", { status: "error", message: "Broken" }),
      ],
      null,
    );
    expect(rows.map((row) => [row.name, row.actions.map((action) => action.kind)])).toEqual([
      ["Claude", ["checkAgain"]],
      ["Codex (me@school.edu)", ["addAccount"]],
      ["Codex (Codex account 2)", ["setUp", "removeAccount"]],
    ]);
  });

  it("shows agents while the server's facts are still on their way", () => {
    const rows = buildTeamSetupRows([provider("claudeAgent")], null);
    expect(rows.map((entry) => entry.id)).toEqual(["provider:claudeagent"]);
  });
});

describe("AIs that are not installed", () => {
  const missing = provider("antigravity", { enabled: false, installed: false, status: "disabled" });

  it("are only an offer once one AI is ready", () => {
    const rows = buildTeamSetupRows([provider("claudeAgent"), missing], windowsFacts());
    expect(row(rows, "provider:antigravity")?.state).toBe("info");
    expect(row(rows, "provider:antigravity")?.actions.map((action) => action.kind)).toEqual([
      "setUp",
    ]);
  });

  it("need the person while no AI is ready", () => {
    const rows = buildTeamSetupRows([missing], windowsFacts());
    expect(row(rows, "provider:antigravity")?.state).toBe("needsAction");
  });
});

describe("teamShellCommand", () => {
  it("quotes paths for PowerShell and sh, and leaves plain names alone", () => {
    expect(teamShellCommand("windows", "claude", "auth login")).toBe("claude auth login");
    expect(teamShellCommand("windows", "C:\\it's\\claude.exe", "auth login")).toBe(
      "& 'C:\\it''s\\claude.exe' auth login",
    );
    expect(teamShellCommand("linux", "/home/me/.local/bin/claude", "auth login")).toBe(
      "'/home/me/.local/bin/claude' auth login",
    );
  });

  it("says what each AI needs, and lists OpenCode as the free choice to set up", () => {
    const rows = buildTeamSetupRows(
      [
        provider("claudeAgent"),
        provider("codex"),
        provider("opencode", { enabled: false, installed: false, status: "disabled" }),
      ],
      null,
    );
    expect(row(rows, "provider:claudeagent")?.plan).toBe(
      "Needs a paid Claude plan (Pro or higher).",
    );
    expect(row(rows, "provider:codex")?.plan).toContain("ChatGPT's free plan");
    expect(row(rows, "provider:opencode")).toMatchObject({
      name: "Free or other models (OpenCode)",
      state: "info",
      actions: [{ kind: "setUp", label: "Install" }],
    });
    expect(row(rows, "provider:opencode")?.plan).toContain("Ollama");
  });

  it("does not count a Claude on the Free plan as ready, and offers the free choices", () => {
    const rows = buildTeamSetupRows(
      [
        provider("claudeAgent", {
          auth: { status: "authenticated", type: "free", label: "Claude Free Subscription" },
        }),
      ],
      null,
    );
    expect(row(rows, "provider:claudeagent")).toMatchObject({
      state: "needsAction",
      actions: [
        { kind: "setUp", label: "Try Codex free", target: "codex" },
        { kind: "setUp", label: "Use free models", target: "opencode" },
      ],
    });
    expect(hasReadyAgent(rows)).toBe(false);
  });
});
