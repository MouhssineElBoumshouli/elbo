// team-layer: "Check my setup" rows (team/WINDOWS_RELEASE_PLAN.md section 4a). Plain words and one
// next step per row. The web page and the agent's setup tool build them the same way from the
// provider statuses and the server's setup facts.
import type { ServerProvider } from "@t3tools/contracts/server";
import type { TeamSetupFacts } from "@t3tools/contracts/teamSetup";

import { TEAM_IDENTITY } from "./teamIdentity.ts";
import {
  AGENT_ORDER,
  DEFAULT_BINARIES,
  listedProvider,
  providerFile,
  providerName,
  providerRow,
} from "./teamSetupAgentRows.ts";

export { TEAM_CLAUDE_SIGNED_OUT_MESSAGE } from "./teamSetupAgentRows.ts";

export type TeamSetupActionKind =
  | "install"
  /** An AI's install and sign-in, which upstream's Welcome page runs on the server. */
  | "setUp"
  | "signIn"
  | "update"
  | "turnOn"
  | "useWsl"
  | "dontUse"
  | "useAgain"
  | "checkAgain"
  | "addAccount"
  | "removeAccount";

export interface TeamSetupAction {
  readonly kind: TeamSetupActionKind;
  readonly label: string;
  /** Another AI this step sets up, such as Codex from a Claude row whose plan can't code. */
  readonly target?: ServerProvider["instanceId"];
  /** Typed and started in a terminal the app opens; the user never types it. */
  readonly command?: string;
}

export type TeamSetupRowState = "ready" | "checking" | "needsAction" | "off" | "info";

export interface TeamSetupRow {
  readonly id: string;
  readonly group: "agent" | "agentTool" | "tool";
  readonly name: string;
  readonly state: TeamSetupRowState;
  readonly message: string;
  readonly note?: string;
  /** What this AI needs to work (a paid plan, a free account, a key). */
  readonly plan?: string;
  readonly instanceId?: ServerProvider["instanceId"];
  /** The agent a provider row is for, so the page can show its logo. */
  readonly driver?: ServerProvider["driver"];
  readonly notInstalled?: boolean;
  /** The Codex tool a "Don't use" or "Use again" is for. */
  readonly codexTool?: string;
  readonly actions: ReadonlyArray<TeamSetupAction>;
}

/** The first line of the setup list: why there is something to install at all. */
export const TEAM_SETUP_INTRO =
  "Each AI works through its own coding program. Elbo installs it for you, then you sign in once. No paid plan? Codex works on ChatGPT's free plan, and OpenCode has free models.";
const WINGET = "--exact --source winget --accept-package-agreements --accept-source-agreements";

type Platform = TeamSetupFacts["platform"];

/** Quotes a path for the shell the app's terminal runs: PowerShell on Windows, sh elsewhere. */
export function teamShellCommand(platform: Platform, file: string, args: string): string {
  if (/^[A-Za-z0-9_.-]+$/u.test(file)) return `${file} ${args}`;
  return platform === "windows"
    ? `& '${file.replaceAll("'", "''")}' ${args}`
    : `'${file.replaceAll("'", `'"'"'`)}' ${args}`;
}

function codexToolRows(
  providers: ReadonlyArray<ServerProvider>,
  facts: TeamSetupFacts,
): ReadonlyArray<TeamSetupRow> {
  const codex = providers.find((provider) => provider.driver === "codex" && provider.installed);
  if (codex === undefined) return [];
  const file = providerFile(codex, facts);
  return facts.codexTools.flatMap((tool): ReadonlyArray<TeamSetupRow> => {
    const base = {
      id: `codex-tool:${tool.name}`,
      group: "agentTool" as const,
      name: `Codex tool “${tool.name}”`,
      codexTool: tool.name,
    };
    if (tool.offInApp) {
      return [
        {
          ...base,
          state: "off",
          message: `Codex tool “${tool.name}” is not used in this app.`,
          actions: [{ kind: "useAgain", label: "Use again" }],
        },
      ];
    }
    if (tool.authStatus !== "not_logged_in") return [];
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/u.test(tool.name)) {
      return [
        {
          ...base,
          state: "needsAction",
          message:
            "Rename this Codex tool using letters, numbers, underscores, dots or hyphens before signing in.",
          actions: [{ kind: "dontUse", label: "Don't use in this app" }],
        },
      ];
    }
    return [
      {
        ...base,
        state: "needsAction",
        message: `Codex tool “${tool.name}” needs sign-in.`,
        actions: [
          {
            kind: "signIn",
            label: "Sign in",
            command: teamShellCommand(facts.platform, file, `mcp login ${tool.name}`),
          },
          { kind: "dontUse", label: "Don't use in this app" },
        ],
      },
    ];
  });
}

const RESTART_NOTE = `Restart ${TEAM_IDENTITY.name} so it uses it.`;

function toolRows(facts: TeamSetupFacts): ReadonlyArray<TeamSetupRow> {
  const windows = facts.platform === "windows";
  const git: TeamSetupRow =
    facts.git.path === null
      ? {
          id: "git",
          group: "tool",
          name: "Git",
          state: "needsAction",
          message: `Git is not installed. ${TEAM_IDENTITY.name} needs it to save and compare your work.`,
          actions: windows
            ? [
                {
                  kind: "install",
                  label: "Install",
                  command: `winget install --id Git.Git ${WINGET}`,
                },
              ]
            : facts.platform === "macos"
              ? [{ kind: "install", label: "Install", command: "xcode-select --install" }]
              : [],
          ...(windows || facts.platform === "macos"
            ? {}
            : { note: "Install it with your system's package manager." }),
        }
      : {
          id: "git",
          group: "tool",
          name: "Git",
          state: "ready",
          message: "Git is installed.",
          ...(facts.git.onPath ? {} : { note: RESTART_NOTE }),
          actions: [],
        };
  const ghFile = facts.gh.path ?? "gh";
  const gh: TeamSetupRow =
    facts.gh.path === null
      ? {
          id: "gh",
          group: "tool",
          name: "GitHub CLI",
          state: "needsAction",
          message: "GitHub CLI is not installed. Team projects use it to share work.",
          actions: windows
            ? [
                {
                  kind: "install",
                  label: "Install",
                  command: `winget install --id GitHub.cli ${WINGET}`,
                },
              ]
            : [],
          ...(windows ? {} : { note: "Install it from cli.github.com." }),
        }
      : facts.gh.signedIn
        ? {
            id: "gh",
            group: "tool",
            name: "GitHub CLI",
            state: "ready",
            message: "GitHub CLI is signed in.",
            ...(facts.gh.onPath ? {} : { note: RESTART_NOTE }),
            actions: [],
          }
        : {
            id: "gh",
            group: "tool",
            name: "GitHub CLI",
            state: "needsAction",
            message: "GitHub CLI is signed out.",
            note: "Copy the code it shows, then approve in your browser.",
            actions: [
              {
                kind: "signIn",
                label: "Sign in",
                command: teamShellCommand(
                  facts.platform,
                  ghFile,
                  "auth login --hostname github.com --git-protocol https --web",
                ),
              },
            ],
          };
  const home: ReadonlyArray<TeamSetupRow> =
    facts.homeRepository === null
      ? []
      : [
          {
            id: "home-repository",
            group: "tool",
            name: "User folder",
            state: "info",
            message: `Your user folder is a Git repository (${facts.homeRepository}). ${TEAM_IDENTITY.name} treats project folders inside it as plain folders, so they stay fast.`,
            actions: [],
          },
        ];
  return [git, gh, ...home];
}

/** One ready AI is enough, so another that was never installed is an offer. */
const asOptional = (row: TeamSetupRow): TeamSetupRow =>
  row.notInstalled === true && row.state === "needsAction" ? { ...row, state: "info" } : row;

/** Every row, agents first. `facts` is null until the server answers the first time. */
export function buildTeamSetupRows(
  providers: ReadonlyArray<ServerProvider>,
  facts: TeamSetupFacts | null,
): ReadonlyArray<TeamSetupRow> {
  const agents = providers
    .filter(listedProvider)
    .sort(
      (a, b) =>
        (AGENT_ORDER[a.driver] ?? 4) - (AGENT_ORDER[b.driver] ?? 4) ||
        providerName(a).localeCompare(providerName(b)),
    )
    .map((provider) => providerRow(provider, facts));
  // One "Add another account" per AI that can hold several, on its last ready row.
  const lastReady = new Map(
    agents.flatMap((row, index) =>
      row.state === "ready" && row.driver !== undefined && row.driver in DEFAULT_BINARIES
        ? [[row.driver, index] as const]
        : [],
    ),
  );
  const withAdd = agents.map((row, index) => {
    const extraAccount =
      row.driver !== undefined &&
      row.driver in DEFAULT_BINARIES &&
      String(row.instanceId).toLowerCase() !== String(row.driver).toLowerCase();
    const actions: TeamSetupAction[] = [...row.actions];
    if (row.driver !== undefined && lastReady.get(row.driver) === index) {
      actions.push({ kind: "addAccount", label: "Add another account" });
    }
    // The way out of "Add another account", on the accounts it added.
    if (extraAccount) actions.push({ kind: "removeAccount", label: "Remove" });
    return actions.length === row.actions.length ? row : { ...row, actions };
  });
  const listed = hasReadyAgent(withAdd) ? withAdd.map(asOptional) : withAdd;
  if (facts === null) return listed;
  return [...listed, ...codexToolRows(providers, facts), ...toolRows(facts)];
}

/** True once one AI is ready, which is all the first start needs. */
export const hasReadyAgent = (rows: ReadonlyArray<TeamSetupRow>) =>
  rows.some((row) => row.group === "agent" && row.state === "ready");

/** Rows as plain lines, for the agent's setup tool. */
export function describeTeamSetupRows(rows: ReadonlyArray<TeamSetupRow>): string {
  return rows
    .map((row) => {
      const mark =
        row.state === "ready"
          ? "OK"
          : row.state === "needsAction"
            ? "NEEDS ACTION"
            : row.state.toUpperCase();
      const next = row.actions
        .filter((action) => action.kind !== "addAccount" && action.kind !== "removeAccount")
        .map((action) => action.label)
        .join(" / ");
      return [
        `- [${mark}] ${row.message}`,
        ...(row.note ? [`  ${row.note}`] : []),
        ...(next ? [`  Fix in ${TEAM_IDENTITY.name}: Settings → Check my setup → ${next}`] : []),
      ].join("\n");
    })
    .join("\n");
}
