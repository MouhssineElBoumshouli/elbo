import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2ProviderThread,
  OrchestrationV2ProviderTurn,
} from "@t3tools/contracts/orchestrationV2";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type {
  ServerProviderUsageLimits,
  UsageLimitSourceSnapshots,
} from "@t3tools/contracts/providerUsageLimits";
import type { ServerProvider } from "@t3tools/contracts/server";
import {
  collectLimitAccounts,
  collectLimitPools,
  collectProviderUsageLimits,
  displayLimitWindows,
  hubRoutes,
  instanceHubs,
  sortUsageWindows,
  type LimitPoolWindow,
} from "@t3tools/shared/usageLimits";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";

export type ThreadDetailsLimits =
  | { readonly kind: "instance"; readonly limits: ServerProviderUsageLimits }
  | { readonly kind: "pool"; readonly windows: readonly LimitPoolWindow[] };

// collectLimitAccounts keys its input by environment; the card reads one, so any id serves.
const CARD_ENVIRONMENT = EnvironmentId.make("thread-details");

export function resolveThreadDetailsLimits(
  providerInstanceId: ProviderInstanceId | null,
  model: string | null,
  providers: readonly ServerProvider[],
  sources: UsageLimitSourceSnapshots,
  now: number,
): ThreadDetailsLimits | null {
  const provider = providers.find((entry) => entry.instanceId === providerInstanceId);
  if (!provider) return null;
  const report = collectProviderUsageLimits(provider.instanceId, providers, sources, now, model);
  // Only this instance's data: the report keeps one instance per login, and any other entry may be
  // a different login or workspace, so fall back to the instance's own snapshot.
  const fallbackOwn = provider.usageLimits;
  const fallbackWindows = fallbackOwn
    ? sortUsageWindows(provider.driver, fallbackOwn.windows)
    : undefined;
  const own =
    report?.accounts.find((entry) => entry.instanceId === provider.instanceId)?.limits ??
    (fallbackOwn && fallbackWindows !== fallbackOwn.windows
      ? { ...fallbackOwn, windows: fallbackWindows! }
      : fallbackOwn);
  if (!own) return null;
  const hubs = instanceHubs(provider, sources);
  if (limitsNotice(own) === null || hubs.length === 0) return { kind: "instance", limits: own };
  // An instance sent to a hub reads no limits of its own; its hub pools the accounts it spends.
  return hubPool(provider.driver, model, providers, hubs, now) ?? { kind: "instance", limits: own };
}

export function resolveThreadHttpQuotas(
  providerInstanceId: ProviderInstanceId | null,
  sources: UsageLimitSourceSnapshots,
) {
  if (providerInstanceId === null) return [];
  return sources.flatMap((source) =>
    source.kind === "http"
      ? (source.quotaAccounts ?? []).flatMap((account) =>
          account.providerInstanceId === providerInstanceId
            ? account.windows.map((window) => ({
                key: JSON.stringify([source.id, account.id, window.id]),
                accountLabel: account.label,
                window,
              }))
            : [],
        )
      : [],
  );
}

export function nextPoolReset(window: LimitPoolWindow, now: number) {
  const pooled = window.members.length > 1;
  return (
    window.resets.find((reset) => reset.at > now && (!pooled || reset.restoresPercent > 0)) ?? null
  );
}

function hubPool(
  driver: ServerProvider["driver"],
  model: string | null,
  providers: readonly ServerProvider[],
  sources: UsageLimitSourceSnapshots,
  now: number,
): ThreadDetailsLimits | null {
  const routes = hubRoutes(sources, driver, model);
  const routed = sources.map((source) => ({
    ...source,
    accounts: source.accounts.filter(routes),
  }));
  const readable = routed
    .flatMap((source) => source.accounts)
    .filter((account) => limitsNotice(account.usageLimits) === null);
  if (readable.length === 0) return null;
  // A signed-in login joins the pool only as a fresher reading of an account the hub routes to.
  const signedIn = providers.filter((provider) =>
    readable.some(
      (account) =>
        account.driver === provider.driver &&
        account.workspaceId === provider.auth.workspaceId &&
        account.email !== undefined &&
        account.email.toLowerCase() === provider.auth.email?.toLowerCase(),
    ),
  );
  const presentations = new Map([
    [
      CARD_ENVIRONMENT,
      {
        entry: { target: { label: "" } },
        serverConfig: { providers: signedIn, usageLimitSources: routed },
      },
    ],
  ]);
  const pools = collectLimitPools(collectLimitAccounts(presentations), now);
  return pools.length > 0 ? { kind: "pool", windows: pools.flatMap(displayLimitWindows) } : null;
}

export function poolSources(window: Pick<LimitPoolWindow, "members">) {
  const hubs = window.members.flatMap(({ account }) =>
    account.environments.length === 0 && account.sourceLabel ? [account.sourceLabel] : [],
  );
  const signedIn = window.members.some(({ account }) => account.environments.length > 0);
  return { hubs: [...new Set(hubs)], signedIn };
}

export interface ThreadSpendRow {
  readonly key: string;
  /** Null when provider metadata for the turn's provider thread is unavailable. */
  readonly providerInstanceId: ProviderInstanceId | null;
  /** Null when the provider reported no model for these turns. */
  readonly model: string | null;
  readonly turns: number;
  readonly inputTokens: number;
  /** Part of inputTokens. */
  readonly cachedInputTokens: number;
  readonly outputTokens: number;
  /** Part of outputTokens. */
  readonly reasoningTokens: number;
  readonly totalTokens: number;
  /** Some turns reported partial counts, so the row is a floor. */
  readonly partial: boolean;
}

export interface ThreadSpend {
  readonly rows: readonly ThreadSpendRow[];
  readonly totalTokens: number;
  /** Finished turns that reported no token counts. */
  readonly unmeasuredTurns: number;
  /** True when any row has partial counts or any turn went unmeasured, so totalTokens is a floor. */
  readonly partial: boolean;
}

type SpendTurn = Pick<
  OrchestrationV2ProviderTurn,
  "id" | "providerThreadId" | "model" | "turnTokenUsage"
>;
type SpendThread = Pick<OrchestrationV2ProviderThread, "id" | "providerInstanceId">;

/**
 * Tokens each agent and model spent in the thread, from per-turn usage. Context window
 * snapshots repeat the whole conversation on every turn, so they are never summed here.
 */
export function summarizeThreadSpend(
  providerTurns: readonly SpendTurn[],
  providerThreads: readonly SpendThread[],
): ThreadSpend {
  const instanceByThread = new Map(
    providerThreads.map((thread) => [thread.id, thread.providerInstanceId]),
  );
  const rows = new Map<string, ThreadSpendRow>();
  const seen = new Set<string>();
  let unmeasuredTurns = 0;
  for (const turn of providerTurns) {
    if (seen.has(turn.id)) continue;
    seen.add(turn.id);
    const usage = turn.turnTokenUsage;
    // A local command's counters describe its result, not model work.
    if (usage?.localCommand === true) continue;
    const inputTokens = usage?.inputTokens;
    const outputTokens = usage?.outputTokens;
    if (usage === undefined || (inputTokens === undefined && outputTokens === undefined)) {
      unmeasuredTurns += 1;
      continue;
    }
    const providerInstanceId = instanceByThread.get(turn.providerThreadId) ?? null;
    const reported = usage.models?.length === 1 ? usage.models[0] : undefined;
    const model = turn.model ?? reported ?? null;
    const key = JSON.stringify([providerInstanceId ?? "unknown", model ?? "unknown"]);
    const row = rows.get(key);
    const input = inputTokens ?? 0;
    const output = outputTokens ?? 0;
    rows.set(key, {
      key,
      providerInstanceId,
      model,
      turns: (row?.turns ?? 0) + 1,
      inputTokens: (row?.inputTokens ?? 0) + input,
      cachedInputTokens: (row?.cachedInputTokens ?? 0) + (usage.cachedInputTokens ?? 0),
      outputTokens: (row?.outputTokens ?? 0) + output,
      reasoningTokens: (row?.reasoningTokens ?? 0) + (usage.reasoningTokens ?? 0),
      totalTokens: (row?.totalTokens ?? 0) + input + output,
      partial: (row?.partial ?? false) || usage.usageStatus !== "complete",
    });
  }
  const sorted = [...rows.values()].toSorted(
    (left, right) => right.totalTokens - left.totalTokens || left.key.localeCompare(right.key),
  );
  return {
    rows: sorted,
    totalTokens: sorted.reduce((sum, row) => sum + row.totalTokens, 0),
    unmeasuredTurns,
    partial: unmeasuredTurns > 0 || sorted.some((row) => row.partial),
  };
}

export function isActiveSpendRow(
  row: ThreadSpendRow,
  providerInstanceId: ProviderInstanceId | null,
  model: string | null,
): boolean {
  return (
    row.providerInstanceId !== null &&
    row.providerInstanceId === providerInstanceId &&
    row.model === model
  );
}
