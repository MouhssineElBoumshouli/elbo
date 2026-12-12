import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { T, useGT } from "gt-react";
import { ChevronRight, Inbox } from "lucide-react";
import { useState } from "react";
import { attentionReason } from "./attention";

const batchSize = 25;
const searchThreshold = 5;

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
  const [expanded, setExpanded] = useState(true);
  const [limit, setLimit] = useState(batchSize);
  const [query, setQuery] = useState("");
  const quickChatLabel = gt`Quick chat`;
  const pending = threads.flatMap((thread) => {
    const reason = attentionReason(thread);
    return reason ? [{ thread, reason }] : [];
  });
  const needle = query.trim().toLocaleLowerCase();
  const requests = needle
    ? pending.filter(({ thread, reason }) =>
        [thread.title, projectTitle(thread) ?? quickChatLabel, reason].some((value) =>
          value.toLocaleLowerCase().includes(needle),
        ),
      )
    : pending;
  const remainingCount = requests.length - limit;
  return (
    <section
      data-elbo-inbox=""
      aria-label={gt`Inbox`}
      className="mb-2 border-b border-border/60 pb-2"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
          setLimit(batchSize);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Inbox className="size-4 shrink-0" aria-hidden />
        <T>Inbox</T>
        <span
          className={
            pending.length
              ? "ms-auto rounded-md bg-foreground/10 px-1.5 py-0.5 text-2xs leading-none font-semibold text-foreground tabular-nums"
              : "ms-auto text-xs text-muted-foreground"
          }
        >
          {pending.length || gt`All clear`}
        </span>
        <ChevronRight
          aria-hidden
          className={
            expanded
              ? "size-3.5 shrink-0 rotate-90 transition-transform duration-150 motion-reduce:transition-none"
              : "size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
          }
        />
      </button>
      {expanded && pending.length > searchThreshold ? (
        <input
          type="search"
          aria-label={gt`Filter inbox`}
          placeholder={gt`Filter by chat, project or request`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(batchSize);
          }}
          className="my-1.5 w-full rounded-lg border border-border/80 bg-background/90 px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
        />
      ) : null}
      {expanded && pending.length > 0 && !requests.length ? (
        <p role="status" className="px-2 py-2.5 text-center text-xs text-muted-foreground">
          <T>No matching requests</T>
        </p>
      ) : null}
      {expanded && requests.length > 0 ? (
        <div className="mt-1 flex max-h-56 flex-col gap-0.5 overflow-y-auto">
          {requests.slice(0, limit).map(({ thread, reason }) => (
            <button
              key={thread.environmentId + ":" + thread.id}
              type="button"
              data-elbo-inbox-item=""
              onClick={() => onOpen(thread)}
              className="block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span className="flex items-center gap-2 text-xs">
                <span className="truncate font-medium text-muted-foreground">
                  {projectTitle(thread) ?? quickChatLabel}
                </span>
                <span
                  data-elbo-inbox-reason=""
                  className="ms-auto shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-2xs leading-none font-medium text-muted-foreground"
                >
                  {reason}
                </span>
              </span>
              <span className="mt-0.5 line-clamp-2 break-words text-sm text-foreground">
                {thread.title}
              </span>
            </button>
          ))}
          {remainingCount > 0 ? (
            <button
              type="button"
              className="mt-0.5 w-full cursor-pointer rounded-lg py-1.5 text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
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
