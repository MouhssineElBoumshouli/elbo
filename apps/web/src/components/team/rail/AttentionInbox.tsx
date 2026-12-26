import {
  threadRuntimeIsActive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { T, useGT } from "gt-react";
import { ChevronRight, Inbox } from "lucide-react";
import { useState } from "react";
import { useAttention } from "./useAttention";

const batchSize = 25;
const searchThreshold = 5;

/**
 * Quiet, single-purpose sidebar attention strip.
 * Only renders when chats genuinely need your input (approval / question / plan) or are actively
 * running — never duplicates the main sidebar chat list below.
 */
export function AttentionInbox({
  threads,
  projectTitle,
  onOpen,
}: {
  readonly threads: readonly EnvironmentThreadShell[];
  readonly projectTitle: (thread: EnvironmentThreadShell) => string | null;
  readonly onOpen: (thread: EnvironmentThreadShell) => void;
}) {
  const gt = useGT();
  const attention = useAttention();
  const [expanded, setExpanded] = useState(true);
  const [limit, setLimit] = useState(batchSize);
  const [query, setQuery] = useState("");
  const quickChatLabel = gt`Quick chat`;
  const runningLabel = gt`Running`;

  const nonArchived = threads.filter((thread) => thread.archivedAt == null);
  const pending = nonArchived.flatMap((thread) => {
    const reason = attention(thread);
    return reason ? [{ thread, reason, running: false }] : [];
  });
  const activeOnly = nonArchived.flatMap((thread) => {
    if (attention(thread) !== null) return [];
    if (!threadRuntimeIsActive(thread.runtime)) return [];
    return [{ thread, reason: runningLabel, running: true }];
  });
  const items = [...pending, ...activeOnly];

  if (items.length === 0) return null;

  // A filter in use keeps its box, or a list that got shorter could not be cleared.
  const showsFilter = items.length > searchThreshold || query !== "";
  const needle = query.trim().toLocaleLowerCase();
  const requests = needle
    ? items.filter(({ thread, reason }) =>
        [thread.title, projectTitle(thread) ?? quickChatLabel, reason].some((value) =>
          value.toLocaleLowerCase().includes(needle),
        ),
      )
    : items;
  const visible = requests.slice(0, limit);
  const remainingCount = requests.length - limit;

  return (
    <section
      data-elbo-inbox=""
      aria-label={gt`Inbox`}
      className="mb-2 rounded-lg border border-border/65 bg-muted/30 p-1.5"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
          setLimit(batchSize);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Inbox className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <T>Inbox</T>
        <span className="ms-auto flex items-center gap-1 tabular-nums">
          {pending.length > 0 ? (
            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-2xs leading-none font-semibold text-warning-foreground">
              {pending.length}
            </span>
          ) : null}
          {activeOnly.length > 0 ? (
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-2xs leading-none font-semibold text-primary">
              {activeOnly.length}
            </span>
          ) : null}
        </span>
        <ChevronRight
          aria-hidden
          className={
            expanded
              ? "size-3 shrink-0 rotate-90 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none"
              : "size-3 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none"
          }
        />
      </button>

      {expanded && showsFilter ? (
        <input
          type="search"
          aria-label={gt`Filter inbox`}
          placeholder={gt`Filter active requests`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(batchSize);
          }}
          className="mt-1.5 w-full rounded-md border border-border/80 bg-background px-2 py-1 text-xs outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
        />
      ) : null}

      {expanded && items.length > 0 && !requests.length ? (
        <p role="status" className="px-2 py-2 text-center text-xs text-muted-foreground">
          <T>No matching requests</T>
        </p>
      ) : null}

      {expanded && visible.length > 0 ? (
        <div className="mt-1 flex max-h-48 flex-col gap-0.5 overflow-y-auto">
          {visible.map(({ thread, reason, running }) => (
            <button
              key={thread.environmentId + ":" + thread.id}
              type="button"
              data-elbo-inbox-item=""
              onClick={() => onOpen(thread)}
              className="flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-1.5 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span className="flex items-center gap-1.5 text-xs">
                <span
                  aria-hidden
                  className={
                    running
                      ? "size-1.5 shrink-0 rounded-full bg-primary"
                      : "size-1.5 shrink-0 rounded-full bg-warning"
                  }
                />
                <span className="min-w-0 grow truncate font-medium text-foreground">
                  {thread.title}
                </span>
                <span
                  data-elbo-inbox-reason=""
                  className="shrink-0 rounded bg-muted px-1 py-0.5 text-2xs leading-none font-medium text-muted-foreground"
                >
                  {reason}
                </span>
              </span>
              <span className="truncate ps-3 text-2xs text-muted-foreground">
                {projectTitle(thread) ?? quickChatLabel}
              </span>
            </button>
          ))}
          {remainingCount > 0 ? (
            <button
              type="button"
              className="mt-0.5 w-full cursor-pointer rounded-md py-1 text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              onClick={() => setLimit((n) => n + batchSize)}
            >
              {gt`Show more (${{ count: remainingCount }} remaining)`}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
