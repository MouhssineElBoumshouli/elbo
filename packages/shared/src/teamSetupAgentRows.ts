// team-layer: the AI rows of "Check my setup" (split from teamSetupRows.ts). One row per AI
// instance, in plain words, with one next step.
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { TeamSetupFacts } from "@t3tools/contracts/teamSetup";

import {
  TEAM_CLAUDE_FREE_PLAN_MESSAGE,
  TEAM_OPENCODE_TITLE,
  teamAgentPlanLine,
  teamPlanLacksCoding,
} from "./teamAgentPlans.ts";
import { TEAM_IDENTITY } from "./teamIdentity.ts";
import type { TeamSetupRow } from "./teamSetupRows.ts";

export const TEAM_CLAUDE_SIGNED_OUT_MESSAGE =
  "Claude is signed out on this computer. Sign in again to use Claude here.";

const NAMES: Readonly<Record<string, string>> = {
  claudeAgent: "Claude",
  codex: "Codex",
  antigravity: "Antigravity (Google)",
  opencode: TEAM_OPENCODE_TITLE,
};

const WSL_DRIVERS: Readonly<Record<string, "claude" | "codex">> = {
  claudeAgent: "claude",
  codex: "codex",
};
export const DEFAULT_BINARIES: Readonly<Record<string, string>> = {
  claudeAgent: "claude",
  codex: "codex",
};

export const providerName = (provider: ServerProvider) =>
  NAMES[provider.driver] ?? provider.displayName ?? provider.driver;

/** "Codex (me@school.edu)": with two accounts of one AI, the rows say which is which. */
function rowName(provider: ServerProvider): string {
  const name = providerName(provider);
  const account =
    provider.auth.email ??
    (String(provider.instanceId) !== String(provider.driver) ? provider.displayName : undefined);
  return account === undefined || account === name ? name : `${name} (${account})`;
}

export function providerFile(provider: ServerProvider, facts: TeamSetupFacts | null): string {
  const found = facts?.executables.find((entry) => entry.instanceId === provider.instanceId);
  return found?.path ?? DEFAULT_BINARIES[provider.driver] ?? provider.driver;
}

function wslNote(provider: ServerProvider, facts: TeamSetupFacts | null) {
  const key = WSL_DRIVERS[provider.driver];
  if (facts?.platform !== "windows" || facts.wsl === null || key === undefined) return null;
  if (!facts.wsl[key]) return null;
  const name = providerName(provider);
  return {
    note: `${name} is also installed in ${facts.wsl.distro} (WSL), with its own sign-in. Set it up on Windows here, or use the one in ${facts.wsl.distro}.`,
    action: { kind: "useWsl", label: `Use the one in ${facts.wsl.distro}` } as const,
  };
}

export function providerRow(provider: ServerProvider, facts: TeamSetupFacts | null): TeamSetupRow {
  const row = providerState(provider, facts);
  const plan = teamAgentPlanLine(provider.driver);
  return plan === null ? row : { ...row, plan };
}

function providerState(provider: ServerProvider, facts: TeamSetupFacts | null): TeamSetupRow {
  const name = providerName(provider);
  const base = {
    id: `provider:${provider.instanceId}`,
    group: "agent" as const,
    name: rowName(provider),
    instanceId: provider.instanceId,
    driver: provider.driver,
  };
  // Antigravity and OpenCode are off until set up; for a new user "off" and "not installed" are
  // the same step.
  if (
    (provider.driver === "antigravity" || provider.driver === "opencode") &&
    (!provider.installed || !provider.enabled)
  ) {
    return {
      ...base,
      state: "needsAction",
      notInstalled: true,
      message: `${provider.driver === "opencode" ? "OpenCode" : name} is not set up on this computer. ${TEAM_IDENTITY.name} installs it for you.`,
      actions: [{ kind: "setUp", label: "Install" }],
    };
  }
  if (!provider.enabled || provider.status === "disabled") {
    return {
      ...base,
      state: "off",
      message: `${name} is turned off in this app.`,
      actions: [{ kind: "turnOn", label: "Turn on" }],
    };
  }
  if (!provider.installed && provider.status === "warning" && provider.auth.status === "unknown") {
    return { ...base, state: "checking", message: `Checking ${name}…`, actions: [] };
  }
  const wsl = wslNote(provider, facts);
  const withWsl = (row: TeamSetupRow): TeamSetupRow =>
    wsl === null ? row : { ...row, note: wsl.note, actions: [...row.actions, wsl.action] };
  if (!provider.installed) {
    return withWsl({
      ...base,
      state: "needsAction",
      notInstalled: true,
      message: `${name} is not installed on this computer.`,
      actions: [{ kind: "setUp", label: "Install" }],
    });
  }
  // A fresh Claude cannot say whether it is signed in (the Windows first-run job saw "Could not
  // verify Claude authentication status"); for a new user that means: sign in.
  const signInUnknown =
    provider.driver === "claudeAgent" &&
    provider.auth.status === "unknown" &&
    provider.status !== "ready";
  if (provider.auth.status === "unauthenticated" || signInUnknown) {
    return withWsl({
      ...base,
      state: "needsAction",
      message:
        provider.driver === "claudeAgent"
          ? TEAM_CLAUDE_SIGNED_OUT_MESSAGE
          : provider.driver === "antigravity"
            ? `${name} is signed out on this computer. Sign in with your Google account.`
            : `${name} is signed out on this computer. Sign in to use ${name} here.`,
      actions: [{ kind: "setUp", label: "Sign in" }],
    });
  }
  if (teamPlanLacksCoding(provider)) {
    return {
      ...base,
      state: "needsAction",
      message: TEAM_CLAUDE_FREE_PLAN_MESSAGE,
      actions: [
        { kind: "setUp", label: "Try Codex free", target: ProviderInstanceId.make("codex") },
        { kind: "setUp", label: "Use free models", target: ProviderInstanceId.make("opencode") },
      ],
    };
  }
  if (provider.compatibilityAdvisory?.status === "broken") {
    return {
      ...base,
      state: "needsAction",
      message: `${name} is too old for this app. Update it to keep using it.`,
      actions: [{ kind: "update", label: "Update" }],
    };
  }
  if (provider.status === "ready") {
    return { ...base, state: "ready", message: `${name} is ready.`, actions: [] };
  }
  // The provider's own words go under Details, never as the main line.
  return {
    ...base,
    state: "needsAction",
    message: `${name} could not start on this computer. Check again, or reinstall it if this stays.`,
    ...(provider.message ? { note: `Details: ${provider.message}` } : {}),
    actions: [{ kind: "checkAgain", label: "Check again" }],
  };
}

/** Claude, Codex, Antigravity and OpenCode always get a row; another agent only once installed and on. */
export const listedProvider = (provider: ServerProvider) =>
  provider.driver in NAMES || (provider.installed && provider.enabled);

export const AGENT_ORDER: Readonly<Record<string, number>> = {
  claudeAgent: 0,
  codex: 1,
  antigravity: 2,
  opencode: 3,
};
