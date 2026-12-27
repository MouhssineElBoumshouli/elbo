// team-layer: "Check my setup" (team/WINDOWS_RELEASE_PLAN.md section 4a). One row per provider and
// tool, in plain words, with one button for the next step. An AI installs and signs in through
// upstream's Welcome page; Git, the GitHub CLI and Codex tools run in an app terminal. A row turns
// green by itself once it is checked again.
import { useAtomValue } from "@effect/atom-react";
import { AuthProvidersManageScope, AuthTerminalOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { TeamSetupFacts } from "@t3tools/contracts/teamSetup";
import {
  buildTeamSetupRows,
  TEAM_SETUP_INTRO,
  type TeamSetupAction,
  type TeamSetupRow,
} from "@t3tools/shared/teamSetupRows";
import { useNavigate } from "@tanstack/react-router";
import { FolderGit2Icon, GithubIcon, PlugIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { usePersistEnvironmentProviderInstanceMutation } from "../../../hooks/useSettings";
import { withProviderEnabled } from "@t3tools/client-runtime/provider-instance-settings";
import { serverEnvironment } from "../../../state/server";
import { useEnvironmentScope } from "../../../state/session";
import { teamSetup } from "../../../state/teamSetup";
import { useAtomCommand } from "../../../state/use-atom-command";
import { cn } from "../../../lib/utils";
import { ProviderInstanceIcon } from "../../chat/ProviderInstanceIcon";
import { AntigravityIcon, ClaudeAI, GitIcon, OpenAI } from "../../Icons";
import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { TeamOpenCodeChoice } from "./TeamOpenCodeChoice";
import { TeamSetupTerminal, type TeamSetupRun } from "./TeamSetupTerminal";
import { toastIfFailed } from "../failureToast";
import { newAccountInstance } from "./newAccount";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity";

// Shared facts cache by environmentId so "Check again" on Setup immediately updates TeamRail's dot.
const sharedFactsByEnv = new Map<EnvironmentId, TeamSetupFacts>();
const factsListeners = new Set<() => void>();
const publishSharedFacts = (environmentId: EnvironmentId, facts: TeamSetupFacts) => {
  sharedFactsByEnv.set(environmentId, facts);
  for (const listener of factsListeners) listener();
};

/** The rows for one environment, kept current with the provider statuses. */
export function useTeamSetupRows(environmentId: EnvironmentId) {
  const providers = useAtomValue(serverEnvironment.providersValueAtom(environmentId));
  const loadFacts = useAtomCommand(teamSetup.facts, { reportFailure: false });
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    reportFailure: false,
  });
  const [facts, setLocalFacts] = useState<TeamSetupFacts | null>(
    () => sharedFactsByEnv.get(environmentId) ?? null,
  );
  const [checking, setChecking] = useState(false);

  const setFacts = (next: TeamSetupFacts) => {
    publishSharedFacts(environmentId, next);
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to shared setup facts so Setup and TeamRail stay in sync
  useEffect(() => {
    const sync = () => setLocalFacts(sharedFactsByEnv.get(environmentId) ?? null);
    sync();
    factsListeners.add(sync);
    return () => {
      factsListeners.delete(sync);
    };
  }, [environmentId]);

  const load = async (refresh: boolean) => {
    const result = await loadFacts({ environmentId, input: { refresh } });
    if (result._tag === "Success") publishSharedFacts(environmentId, result.value);
    return result;
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the server for this computer's setup facts when the environment changes
  useEffect(() => {
    void loadFacts({ environmentId, input: {} }).then((result) => {
      if (result._tag === "Success") publishSharedFacts(environmentId, result.value);
    });
  }, [environmentId, loadFacts]);

  const checkAgain = async () => {
    setChecking(true);
    const refreshed = await refreshProviders({ environmentId, input: {} });
    const loaded = await load(true);
    setChecking(false);
    toastIfFailed("Could not check your setup", refreshed._tag === "Failure" ? refreshed : loaded);
  };

  return {
    rows: buildTeamSetupRows(providers ?? [], facts),
    checking,
    checkAgain,
    reloadFacts: () => load(true),
    setFacts,
  };
}

const STATE_LOOK: Record<TeamSetupRow["state"], { pill: string; word: string }> = {
  ready: { pill: "bg-success/12 text-success", word: "Ready" },
  needsAction: { pill: "bg-warning/14 text-warning-foreground", word: "Needs you" },
  info: { pill: "bg-muted text-muted-foreground", word: "Good to know" },
  off: { pill: "bg-muted text-muted-foreground", word: "Off" },
  checking: { pill: "bg-muted text-muted-foreground", word: "Checking…" },
};

/** Each row's mark: the agent's logo, or an icon for the tool; the state shows in the pill. */
function RowMark({ row }: { readonly row: TeamSetupRow }) {
  if (row.driver === "codex") return <OpenAI className="size-4.5 text-foreground" />;
  if (row.driver === "claudeAgent") return <ClaudeAI className="size-4.5 text-[#d97757]" />;
  if (row.driver === "antigravity") return <AntigravityIcon className="size-4.5" />;
  if (row.driver !== undefined)
    return (
      <ProviderInstanceIcon
        driverKind={row.driver}
        displayName={row.name}
        iconClassName="size-4.5"
      />
    );
  if (row.group === "agentTool") return <PlugIcon className="size-4.5" />;
  if (row.id === "git") return <GitIcon className="size-4.5" />;
  if (row.id === "gh") return <GithubIcon className="size-4.5 text-foreground" />;
  if (row.id === "home-repository") return <FolderGit2Icon className="size-4.5" />;
  return (
    <span className="text-xs font-bold">
      {row.name
        .replace(/[^\p{L}\p{N}]/gu, "")
        .slice(0, 1)
        .toUpperCase()}
    </span>
  );
}

function RowBadge({ row }: { readonly row: TeamSetupRow }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground",
        row.state === "off" ? "bg-muted opacity-60" : "bg-muted",
      )}
    >
      <RowMark row={row} />
    </div>
  );
}

function StatusPill({ state }: { readonly state: TeamSetupRow["state"] }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        STATE_LOOK[state].pill,
      )}
    >
      {state === "ready" || state === "needsAction" ? (
        <span aria-hidden className="size-1.5 rounded-full bg-current" />
      ) : null}
      {STATE_LOOK[state].word}
    </span>
  );
}

export type TeamSetupState = ReturnType<typeof useTeamSetupRows>;

export function TeamSetupRows({
  environmentId,
  setup,
  focusRow,
}: {
  readonly environmentId: EnvironmentId;
  readonly setup: TeamSetupState;
  /** The row a chat's "Fix it" opened the page at. */
  readonly focusRow?: string | undefined;
}) {
  const { rows, reloadFacts, setFacts } = setup;
  const providers = useAtomValue(serverEnvironment.providersValueAtom(environmentId));
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    reportFailure: false,
  });
  const choose = useAtomCommand(teamSetup.choose, { reportFailure: false });
  const persistProviderInstance = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const canOperateTerminal = useEnvironmentScope(environmentId, AuthTerminalOperateScope);
  const canManageProviders = useEnvironmentScope(environmentId, AuthProvidersManageScope);
  const navigate = useNavigate();
  const [run, setRun] = useState<TeamSetupRun | null>(null);
  const [busyRow, setBusyRow] = useState<string | null>(null);
  const hasDesktop = typeof window !== "undefined" && window.desktopBridge !== undefined;

  // One solid button at a time: the first thing left to do.
  const nextRowId = rows.find((row) => row.state === "needsAction")?.id;

  const refreshRow = async (row: TeamSetupRow) => {
    await refreshProviders({
      environmentId,
      input: row.instanceId === undefined ? {} : { instanceId: row.instanceId },
    });
    await reloadFacts();
  };

  const act = async (row: TeamSetupRow, action: TeamSetupAction) => {
    const setupFor = action.target ?? row.instanceId;
    if (action.kind === "setUp" && setupFor !== undefined) {
      await navigate({
        to: "/welcome",
        search: { setup: setupFor },
        hash: `agents:${environmentId}`,
      });
      return;
    }
    if ((action.kind === "install" || action.kind === "signIn") && action.command) {
      setRun({
        label: `${action.label}: ${row.name}`,
        command: action.command,
        providerInstanceId: row.instanceId,
        rowId: row.id,
      });
      return;
    }
    setBusyRow(row.id);
    await perform(row, action).catch(() => undefined);
    setBusyRow(null);
  };

  const perform = async (row: TeamSetupRow, action: TeamSetupAction) => {
    const provider = providers?.find((entry) => entry.instanceId === row.instanceId);
    if (action.kind === "turnOn" && provider !== undefined && serverConfig !== null) {
      const instance = serverConfig.settings.providerInstances[provider.instanceId] ?? {
        driver: provider.driver,
      };
      const saved = await persistProviderInstance({
        operation: "upsert",
        instanceId: provider.instanceId,
        instance: withProviderEnabled(instance, true),
      });
      if (toastIfFailed(`Could not turn on ${row.name}`, saved)) return;
      await refreshRow(row);
    } else if ((action.kind === "dontUse" || action.kind === "useAgain") && row.codexTool) {
      const result = await choose({
        environmentId,
        input: { codexTool: row.codexTool, use: action.kind === "useAgain" },
      });
      if (result._tag === "Success") setFacts(result.value);
      else toastIfFailed(`Could not change ${row.name}`, result);
    } else if (action.kind === "useWsl") {
      await window.desktopBridge?.setWslBackendEnabled(true);
      toastManager.add({
        type: "success",
        title: "Ubuntu (WSL) is on",
        description:
          "Open a project folder from Ubuntu to use the agents installed there, with their own sign-ins.",
      });
    } else if (action.kind === "addAccount" && provider !== undefined && serverConfig !== null) {
      const instance = newAccountInstance(provider, providers ?? []);
      const saved = await persistProviderInstance({ operation: "upsert", ...instance });
      if (saved._tag === "Failure") {
        toastManager.add({ type: "error", title: "Could not add the account" });
        return;
      }
      await refreshProviders({ environmentId, input: { instanceId: instance.instanceId } });
      await reloadFacts();
      toastManager.add({
        type: "success",
        title: "Account added",
        description: `Click Sign in on "${instance.instance.displayName}" and sign in with your other account. ${TEAM_IDENTITY.name} asks before it ever switches a chat to it.`,
      });
    } else if (action.kind === "removeAccount" && provider !== undefined) {
      const removed = await persistProviderInstance({
        operation: "remove",
        instanceId: provider.instanceId,
      });
      if (removed._tag === "Failure") {
        toastManager.add({ type: "error", title: "Could not remove the account" });
        return;
      }
      await reloadFacts();
      toastManager.add({ type: "success", title: `${row.name} removed` });
    } else if (action.kind === "update") {
      await navigate({
        to: "/settings/providers",
        ...(row.instanceId ? { search: { environmentId, instanceId: row.instanceId } } : {}),
      });
    } else {
      await refreshRow(row);
    }
  };

  const disabledFor = (action: TeamSetupAction) => {
    if (action.kind === "install" || action.kind === "signIn")
      return !canOperateTerminal || run !== null;
    if (action.kind === "setUp") return !canManageProviders;
    if (
      action.kind === "turnOn" ||
      action.kind === "dontUse" ||
      action.kind === "useAgain" ||
      action.kind === "addAccount" ||
      action.kind === "removeAccount"
    ) {
      return !canManageProviders;
    }
    return false;
  };

  const shown = rows.map((row) => ({
    ...row,
    actions: row.actions.filter((action) => action.kind !== "useWsl" || hasDesktop),
  }));

  const scrolledFocusRowRef = useRef<string | undefined>(undefined);
  const groups = [
    { title: "AI", rows: shown.filter((row) => row.group !== "tool") },
    { title: "Tools", rows: shown.filter((row) => row.group === "tool") },
  ];

  return (
    <>
      {shown.some((row) => row.group === "agent" && row.state !== "ready") ? (
        <p className="text-sm text-muted-foreground" data-team-setup-intro>
          {TEAM_SETUP_INTRO}
        </p>
      ) : null}
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => (
          <section key={group.title ?? "rows"} className="flex flex-col gap-2">
            {group.title ? (
              <h3 className="ms-1 text-xs font-semibold text-muted-foreground">{group.title}</h3>
            ) : null}
            <div className="divide-y divide-border overflow-hidden rounded-xl border bg-card">
              {group.rows.map((row) => (
                <div
                  key={row.id}
                  data-team-setup-row={row.id}
                  ref={(node) => {
                    if (
                      node !== null &&
                      focusRow !== undefined &&
                      row.id === focusRow &&
                      scrolledFocusRowRef.current !== focusRow
                    ) {
                      scrolledFocusRowRef.current = focusRow;
                      node.scrollIntoView({ block: "center" });
                    }
                  }}
                  className={cn(
                    "flex flex-wrap items-center gap-3.5 px-4 py-3.5",
                    row.id === focusRow && "bg-primary/6 ring-2 ring-primary/30 ring-inset",
                  )}
                >
                  <RowBadge row={row} />
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="text-sm font-semibold wrap-anywhere">{row.name}</div>
                    {/* The "Ready" pill already says it for a working AI. */}
                    {row.state === "ready" && row.driver !== undefined ? null : (
                      <div className="mt-0.5 text-sm text-muted-foreground">{row.message}</div>
                    )}
                    {row.note ? (
                      <div className="mt-1 text-xs text-muted-foreground/80">{row.note}</div>
                    ) : null}
                    {row.plan ? (
                      <div className="mt-1 text-xs text-muted-foreground/80" data-team-agent-plan>
                        {row.plan}
                      </div>
                    ) : null}
                    {row.driver === "opencode" && row.state === "ready" ? (
                      <OpenCodeChoiceFor
                        environmentId={environmentId}
                        instanceId={row.instanceId}
                      />
                    ) : null}
                  </div>
                  {row.actions.length === 0 || row.state === "ready" ? (
                    <StatusPill state={row.state} />
                  ) : null}
                  {row.actions.length === 0 ? null : (
                    <div className="ms-auto flex max-w-full flex-wrap justify-end gap-2">
                      {row.actions.map((action, index) => (
                        <Button
                          key={`${action.kind}:${action.label}`}
                          size="sm"
                          variant={index === 0 && row.id === nextRowId ? "default" : "outline"}
                          disabled={busyRow === row.id || disabledFor(action)}
                          onClick={() => void act(row, action)}
                        >
                          {action.label}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      {!canOperateTerminal && shown.some((row) => row.state === "needsAction") ? (
        <p className="px-4 py-2 text-xs text-muted-foreground">
          This connection cannot run setup steps on this computer.
        </p>
      ) : null}
      {run !== null ? (
        <div className="px-4 pb-4">
          <TeamSetupTerminal
            key={run.command}
            environmentId={environmentId}
            run={run}
            onFinished={() => {
              const row = rows.find((entry) => entry.id === run.rowId);
              if (row !== undefined) void refreshRow(row);
              else void reloadFacts();
            }}
            onClose={() => {
              setRun(null);
              void reloadFacts();
            }}
          />
        </div>
      ) : null}
    </>
  );
}

function OpenCodeChoiceFor(props: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId | undefined;
}) {
  const providers = useAtomValue(serverEnvironment.providersValueAtom(props.environmentId));
  const provider = providers?.find((entry) => entry.instanceId === props.instanceId);
  if (provider === undefined) return null;
  return (
    <div className="mt-3">
      <TeamOpenCodeChoice environmentId={props.environmentId} provider={provider} />
    </div>
  );
}
