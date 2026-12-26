import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { HandoffEndpoints } from "@t3tools/client-runtime/handoff";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2ContextHandoff,
  OrchestrationV2ContextHandoffStats,
  OrchestrationV2TurnItem,
} from "@t3tools/contracts/orchestrationV2";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { msg, part, plural, useGT, useMessages, type Msg } from "gt-react";
import { ArrowRightLeftIcon, ChevronRightIcon } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "../../lib/utils";
import {
  applyProviderInstanceSettings,
  deriveProviderInstanceEntries,
  type ProviderInstanceEntry,
} from "../../providerInstances";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { environmentThreadDetails } from "../../state/threads";
import { getTriggerDisplayModelName } from "./providerIconUtils";
import { useFormatTokens } from "./ThreadTokenSpend";

export interface ContextHandoffEndpointNames {
  readonly agent: string;
  readonly model: string | null;
}

const STRATEGY_LABEL: Record<OrchestrationV2ContextHandoff["strategy"], string | Msg> = {
  delta_since_target_last_seen: msg`What changed since this agent last saw the thread`,
  full_thread_summary: msg`The thread's history`,
  fork_delta_summary: msg`What changed in the fork`,
  checkpoint_summary: msg`A checkpoint summary`,
  manual_context: msg`Context from the parent thread`,
};

function endpointText(endpoint: ContextHandoffEndpointNames): string {
  return endpoint.model === null ? endpoint.agent : `${endpoint.agent} · ${endpoint.model}`;
}

function percentOf(amount: number, whole: number): number {
  return whole > 0 ? Math.max(0, Math.min(100, Math.round((amount / whole) * 100))) : 0;
}

/**
 * What one agent handed the next: a one-line summary that opens to the coverage, the carried and
 * omitted items, the token estimate against the budget and, when the client has it, the text itself.
 */
export function ContextHandoffCard({
  from,
  to,
  strategy,
  coveredRunOrdinals,
  stats,
  summaryText,
  failed = false,
  defaultOpen = false,
}: {
  readonly from: readonly ContextHandoffEndpointNames[];
  readonly to: ContextHandoffEndpointNames;
  readonly strategy: OrchestrationV2ContextHandoff["strategy"];
  readonly coveredRunOrdinals?: OrchestrationV2ContextHandoff["coveredRunOrdinals"] | undefined;
  /** Absent on handoffs recorded before stats existed. */
  readonly stats?: OrchestrationV2ContextHandoffStats | undefined;
  /** Null when the handoff text stays on the server. */
  readonly summaryText: string | null;
  readonly failed?: boolean;
  readonly defaultOpen?: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const format = useFormatTokens();
  const panelId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [showText, setShowText] = useState(false);
  const route = `${from.map((endpoint) => endpoint.agent).join(", ")}${from.length > 0 ? " → " : ""}${to.agent}`;
  const carried =
    stats === undefined
      ? null
      : stats.omittedItems > 0
        ? m(
            msg`${plural(
              { count: stats.selectedItems },
              {
                one: part`${{ count: stats.selectedItems }} item carried, ${{ omitted: stats.omittedItems }} omitted`,
                other: part`${{ count: stats.selectedItems }} items carried, ${{ omitted: stats.omittedItems }} omitted`,
              },
            )}`,
          )
        : m(
            msg`${plural(
              { count: stats.selectedItems },
              {
                one: part`${{ count: stats.selectedItems }} item carried`,
                other: part`${{ count: stats.selectedItems }} items carried`,
              },
            )}`,
          );
  const tokens =
    stats === undefined ? null : gt`≈${{ tokens: format(stats.estimatedTokens) }} tokens`;
  const totalItems = stats === undefined ? 0 : stats.selectedItems + stats.omittedItems;
  const budget = stats?.budgetTokens;

  return (
    <div data-context-handoff-card className="flex flex-col items-center py-2">
      <div
        className={cn(
          "flex w-full min-w-0 items-center gap-2 text-2xs text-muted-foreground",
          failed && "text-destructive",
        )}
      >
        <span aria-hidden="true" className="h-px flex-1 bg-border/70" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-w-0 max-w-[min(100%,40rem)] cursor-pointer items-center gap-1.5 rounded-full border border-border/70 bg-background px-2.5 py-1 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
        >
          <ArrowRightLeftIcon aria-hidden className="size-3 shrink-0" />
          <span className="shrink-0 font-medium">
            {failed ? gt`Context handoff failed` : gt`Context handoff`}
          </span>
          <span className="min-w-0 truncate opacity-80">
            {[route, carried, tokens].filter((value) => value !== null).join(" · ")}
          </span>
          <ChevronRightIcon
            aria-hidden
            className={cn("size-3 shrink-0 transition-transform", open && "rotate-90")}
          />
        </button>
        <span aria-hidden="true" className="h-px flex-1 bg-border/70" />
      </div>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label={gt`Context handoff details`}
          className="mt-1.5 flex w-full max-w-xl flex-col gap-3 rounded-lg border border-border/60 bg-muted/25 p-3 text-xs"
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-muted-foreground">{gt`From`}</dt>
            <dd className="min-w-0 truncate">
              {from.length === 0 ? gt`Imported history` : from.map(endpointText).join(", ")}
            </dd>
            <dt className="text-muted-foreground">{gt`To`}</dt>
            <dd className="min-w-0 truncate">{endpointText(to)}</dd>
            <dt className="text-muted-foreground">{gt`Coverage`}</dt>
            <dd className="min-w-0">
              {strategy === "manual_context" &&
              (from.length === 0 || stats?.fromProviderInstanceId === "legacy")
                ? gt`Imported thread history`
                : m(STRATEGY_LABEL[strategy])}
              {coveredRunOrdinals === undefined
                ? null
                : coveredRunOrdinals.from === coveredRunOrdinals.to
                  ? ` · ${gt`turn ${{ turn: coveredRunOrdinals.from }}`}`
                  : ` · ${gt`turns ${{ from: coveredRunOrdinals.from }} to ${{ to: coveredRunOrdinals.to }}`}`}
            </dd>
          </dl>

          {stats === undefined ? (
            <p className="text-muted-foreground">
              {gt`Handoff details are not available for this handoff.`}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              <HandoffMeter
                label={gt`Items`}
                fill={percentOf(stats.selectedItems, totalItems)}
                value={gt`${{ carried: stats.selectedItems }} carried · ${{ omitted: stats.omittedItems }} omitted`}
                tone={stats.omittedItems > 0 ? "warning" : null}
              />
              <HandoffMeter
                label={gt`Tokens`}
                fill={budget === undefined ? null : percentOf(stats.estimatedTokens, budget)}
                value={
                  budget === undefined
                    ? gt`≈${{ tokens: format(stats.estimatedTokens) }}`
                    : gt`≈${{ tokens: format(stats.estimatedTokens) }} of ${{ budget: format(budget) }} budget`
                }
                tone={null}
              />
            </div>
          )}

          {summaryText === null ? (
            <p className="text-muted-foreground">
              {gt`Handoff text is not available in this view.`}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-expanded={showText}
                onClick={() => setShowText((value) => !value)}
                className="flex w-fit cursor-pointer items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <ChevronRightIcon
                  aria-hidden
                  className={cn("size-3 transition-transform", showText && "rotate-90")}
                />
                {showText ? gt`Hide handoff text` : gt`Show handoff text`}
              </button>
              {showText ? (
                <pre
                  data-context-handoff-text
                  className="max-h-80 overflow-auto rounded-md border border-border/60 bg-background p-2.5 font-mono text-2xs leading-relaxed whitespace-pre-wrap wrap-anywhere"
                >
                  {summaryText}
                </pre>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** A handoff in the target run's timeline, with what it carried when the server recorded it. */
export function TimelineContextHandoff({
  environmentId,
  item,
  endpoints,
}: {
  readonly environmentId: EnvironmentId;
  readonly item: Extract<OrchestrationV2TurnItem, { type: "handoff" }>;
  readonly endpoints: HandoffEndpoints;
}) {
  const providers =
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ?? EMPTY_SERVER_PROVIDERS;
  const settings = useAtomValue(serverEnvironment.settingsValueAtom(environmentId));
  const handoff = useAtomValue(
    environmentThreadDetails.threadAtom(scopeThreadRef(environmentId, item.threadId)),
    (thread) =>
      thread?.projection.contextHandoffs.find(
        (candidate) => candidate.id === item.contextHandoffId,
      ) ?? null,
  );
  const derived = deriveProviderInstanceEntries(providers);
  const entries = settings ? applyProviderInstanceSettings(derived, settings, null) : derived;
  // The wire drops the copied transcript, so the text shows only where the client holds it.
  const summaryText = item.summary || handoff?.summaryText || null;
  return (
    <ContextHandoffCard
      from={endpoints.from.map((endpoint) =>
        handoffEndpointNames(entries, endpoint.instanceId, endpoint.model),
      )}
      to={handoffEndpointNames(entries, endpoints.to.instanceId, endpoints.to.model)}
      strategy={item.strategy}
      coveredRunOrdinals={handoff?.coveredRunOrdinals}
      stats={handoff?.stats}
      summaryText={summaryText}
      failed={item.status === "failed" || handoff?.status === "failed"}
    />
  );
}

/** The agent's name, and the model's display name when the endpoint names one. */
export function handoffEndpointNames(
  entries: ReadonlyArray<ProviderInstanceEntry>,
  instanceId: ProviderInstanceId,
  model: string | undefined,
): ContextHandoffEndpointNames {
  const entry = entries.find((candidate) => candidate.instanceId === instanceId);
  const agent = entry?.displayName ?? instanceId;
  const slug = model?.trim();
  if (slug === undefined || slug.length === 0) return { agent, model: null };
  const providerModel = entry?.models.find((candidate) => candidate.slug === slug);
  return {
    agent,
    model:
      providerModel !== undefined
        ? getTriggerDisplayModelName(providerModel, entry?.driverKind)
        : slug,
  };
}

function HandoffMeter({
  label,
  fill,
  value,
  tone,
}: {
  readonly label: string;
  /** From 0 to 100. Null hides the bar. */
  readonly fill: number | null;
  readonly value: string;
  readonly tone: "warning" | null;
}) {
  return (
    <div className="grid grid-cols-[4rem_minmax(3rem,1fr)_auto] items-center gap-x-3">
      <span className="text-muted-foreground">{label}</span>
      {fill === null ? (
        <span />
      ) : (
        <span
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={fill}
          className="relative h-[3px] rounded-full bg-muted-foreground/25"
        >
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              tone === "warning" ? "bg-warning" : "bg-foreground/70",
            )}
            style={{ width: `${fill}%` }}
          />
        </span>
      )}
      <span className="text-end font-medium tabular-nums text-foreground/80">{value}</span>
    </div>
  );
}
