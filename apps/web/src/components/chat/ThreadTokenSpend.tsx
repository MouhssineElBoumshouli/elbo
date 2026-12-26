import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2ProviderThread,
  OrchestrationV2ProviderTurn,
} from "@t3tools/contracts/orchestrationV2";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { msg, part, plural, useGT, useMessages } from "gt-react";

import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { cn } from "../../lib/utils";
import {
  applyProviderInstanceSettings,
  deriveProviderInstanceEntries,
} from "../../providerInstances";
import { serverEnvironment } from "../../state/server";
import { environmentThreadDetails } from "../../state/threads";
import { getTriggerDisplayModelName } from "./providerIconUtils";
import { ThreadDetailsSection } from "./ThreadDetailsSection";
import {
  isActiveSpendRow,
  summarizeThreadSpend,
  type ThreadSpend,
  type ThreadSpendRow,
} from "./ThreadDetailsUsage.logic";

const NO_TURNS: readonly OrchestrationV2ProviderTurn[] = [];
const NO_THREADS: readonly OrchestrationV2ProviderThread[] = [];

/** Token spend of the thread so far, read from its loaded projection. */
export function useThreadSpend(environmentId: EnvironmentId, threadId: ThreadId): ThreadSpend {
  const threadAtom = environmentThreadDetails.threadAtom(scopeThreadRef(environmentId, threadId));
  const turns = useAtomValue(threadAtom, (thread) => thread?.projection.providerTurns);
  const threads = useAtomValue(threadAtom, (thread) => thread?.projection.providerThreads);
  return summarizeThreadSpend(turns ?? NO_TURNS, threads ?? NO_THREADS);
}

interface SpendRowLabel {
  readonly agent: string;
  readonly model: string | null;
}

function useSpendRowLabels(
  environmentId: EnvironmentId,
  providers: readonly ServerProvider[],
): (row: ThreadSpendRow) => SpendRowLabel {
  const gt = useGT();
  const settings = useAtomValue(serverEnvironment.settingsValueAtom(environmentId));
  const derived = deriveProviderInstanceEntries(providers);
  const entries = settings ? applyProviderInstanceSettings(derived, settings, null) : derived;
  return (row) => {
    const entry =
      row.providerInstanceId === null
        ? undefined
        : entries.find((candidate) => candidate.instanceId === row.providerInstanceId);
    const model =
      row.model === null ? undefined : entry?.models.find((model) => model.slug === row.model);
    return {
      agent: entry?.displayName ?? row.providerInstanceId ?? gt`Unknown agent`,
      model: model !== undefined ? getTriggerDisplayModelName(model, entry?.driverKind) : row.model,
    };
  };
}

export function useFormatTokens(): (value: number) => string {
  const locale = useFormattingLocale();
  return (value) => formatContextWindowTokens(value, locale);
}

/** One line per agent and model: total tokens, then turns and the input and output split. */
export function ThreadSpendList({
  environmentId,
  spend,
  providers,
  activeProviderInstanceId = null,
  activeModel = null,
  className,
}: {
  readonly environmentId: EnvironmentId;
  readonly spend: ThreadSpend;
  readonly providers: readonly ServerProvider[];
  readonly activeProviderInstanceId?: ProviderInstanceId | null;
  readonly activeModel?: string | null;
  readonly className?: string;
}) {
  const gt = useGT();
  const m = useMessages();
  const format = useFormatTokens();
  const labelOf = useSpendRowLabels(environmentId, providers);
  return (
    <ul className={cn("flex flex-col gap-1", className)} data-thread-spend-list>
      {spend.rows.map((row) => {
        const label = labelOf(row);
        const active = isActiveSpendRow(row, activeProviderInstanceId, activeModel);
        const parts = [
          m(
            msg`${plural(
              { count: row.turns },
              {
                one: part`${{ count: row.turns }} turn`,
                other: part`${{ count: row.turns }} turns`,
              },
            )}`,
          ),
          gt`${{ tokens: format(row.inputTokens) }} in`,
          row.cachedInputTokens > 0
            ? gt`${{ tokens: format(row.cachedInputTokens) }} cached`
            : null,
          gt`${{ tokens: format(row.outputTokens) }} out`,
          row.reasoningTokens > 0 ? gt`${{ tokens: format(row.reasoningTokens) }} reasoning` : null,
        ].filter((value) => value !== null);
        return (
          <li
            key={row.key}
            data-thread-spend-row={row.key}
            aria-current={active ? "true" : undefined}
            className={cn(
              "flex min-w-0 flex-col rounded-md px-2.5 py-1",
              active && "bg-black/[0.035] dark:bg-white/[0.06]",
            )}
          >
            <span className="flex min-w-0 items-baseline gap-2">
              {active ? (
                <span aria-hidden className="size-1.5 shrink-0 self-center rounded-full bg-info" />
              ) : null}
              <span
                className={cn(
                  "min-w-0 flex-1 truncate",
                  active ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {label.model === null
                  ? gt`${{ agent: label.agent }} · Unknown model`
                  : `${label.agent} · ${label.model}`}
              </span>
              <span className="shrink-0 font-medium tabular-nums text-foreground/80">
                {row.partial
                  ? gt`${{ tokens: format(row.totalTokens) }}+ tok`
                  : gt`${{ tokens: format(row.totalTokens) }} tok`}
              </span>
            </span>
            <span className="truncate text-2xs text-muted-foreground tabular-nums">
              {parts.join(" · ")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The thread's token spend in the details card, split by agent and model. */
export function ThreadDetailsSpend({
  environmentId,
  threadId,
  providerInstanceId,
  model,
  providers,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly providerInstanceId: ProviderInstanceId | null;
  readonly model: string | null;
  readonly providers: readonly ServerProvider[];
}) {
  const gt = useGT();
  const m = useMessages();
  const format = useFormatTokens();
  const spend = useThreadSpend(environmentId, threadId);
  if (spend.rows.length === 0) return null;
  return (
    <ThreadDetailsSection
      headingId="thread-details-spend-heading"
      title={gt`Thread token spend`}
      actions={
        <span className="text-2xs font-medium text-muted-foreground tabular-nums">
          {spend.partial
            ? gt`${{ tokens: format(spend.totalTokens) }}+ tok`
            : gt`${{ tokens: format(spend.totalTokens) }} tok`}
        </span>
      }
    >
      <div className="text-xs">
        <ThreadSpendList
          environmentId={environmentId}
          spend={spend}
          providers={providers}
          activeProviderInstanceId={providerInstanceId}
          activeModel={model}
        />
        {spend.unmeasuredTurns > 0 ? (
          <p className="px-2.5 pt-1 text-2xs text-muted-foreground">
            {m(
              msg`${plural(
                { count: spend.unmeasuredTurns },
                {
                  one: part`${{ count: spend.unmeasuredTurns }} more turn reported no token counts.`,
                  other: part`${{ count: spend.unmeasuredTurns }} more turns reported no token counts.`,
                },
              )}`,
            )}
          </p>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
}
