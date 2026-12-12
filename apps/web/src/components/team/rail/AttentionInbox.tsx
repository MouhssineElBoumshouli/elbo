import {
  threadRuntimeIsActive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { T, useGT } from "gt-react";
import { ActivityIcon, ChevronRight, Clock3Icon, Inbox } from "lucide-react";
import { useState } from "react";
import { useNowMinute } from "~/hooks/useNowMinute";
import { attentionReason } from "./attention";

const batchSize = 25;
const searchThreshold = 5;

type SidebarHubTab = "inbox" | "active" | "timeline";
type TimeBucket = "today" | "yesterday" | "week" | "earlier";

function threadTimeMs(thread: EnvironmentThreadShell): number {
  const raw = thread.updatedAt ?? thread.createdAt;
  const parsed = typeof raw === "string" ? Date.parse(raw) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function classifyTimeBucket(timeMs: number, nowMs: number): TimeBucket {
  if (timeMs <= 0) return "earlier";
  const nowDate = new Date(nowMs);
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate(),
  ).getTime();
  const dayMs = 86_400_000;
  if (timeMs >= startOfToday) return "today";
  if (timeMs >= startOfToday - dayMs) return "yesterday";
  if (timeMs >= startOfToday - 7 * dayMs) return "week";
  return "earlier";
}

function shortModelName(model: string | undefined): string | null {
  if (!model) return null;
  const trimmed = model.includes("/") ? (model.split("/").at(-1) ?? model) : model;
  return trimmed.length > 22 ? `${trimmed.slice(0, 21)}…` : trimmed;
}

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
  const [tab, setTab] = useState<SidebarHubTab>("inbox");
  const [limit, setLimit] = useState(batchSize);
  const [query, setQuery] = useState("");
  const quickChatLabel = gt`Quick chat`;
  const runningLabel = gt`Running`;

  const nonArchived = threads.filter((thread) => thread.archivedAt == null);
  const pending = nonArchived.flatMap((thread) => {
    const reason = attentionReason(thread);
    return reason ? [{ thread, reason, running: false }] : [];
  });
  const activeThreads = nonArchived.flatMap((thread) => {
    const reason = attentionReason(thread);
    const running = threadRuntimeIsActive(thread.runtime);
    if (!reason && !running) return [];
    return [{ thread, reason: reason ?? runningLabel, running: !reason && running }];
  });
  const timelineThreads = [...nonArchived]
    .toSorted((a, b) => threadTimeMs(b) - threadTimeMs(a))
    .map((thread) => {
      const reason = attentionReason(thread);
      const running = threadRuntimeIsActive(thread.runtime);
      return {
        thread,
        reason: reason ?? (running ? runningLabel : null),
        running: !reason && running,
      };
    });

  const sourceList = tab === "inbox" ? pending : tab === "active" ? activeThreads : timelineThreads;

  const needle = query.trim().toLocaleLowerCase();
  const requests = needle
    ? sourceList.filter(({ thread, reason }) =>
        [
          thread.title,
          projectTitle(thread) ?? quickChatLabel,
          reason ?? "",
          thread.modelSelection?.model ?? "",
        ].some((value) => value.toLocaleLowerCase().includes(needle)),
      )
    : sourceList;
  const visible = requests.slice(0, limit);
  const remainingCount = requests.length - limit;
  const nowMs = Date.parse(useNowMinute());

  const bucketLabels: Record<TimeBucket, string> = {
    today: gt`Today`,
    yesterday: gt`Yesterday`,
    week: gt`This week`,
    earlier: gt`Earlier`,
  };

  const switchTab = (next: SidebarHubTab) => {
    setTab(next);
    setExpanded(true);
    setLimit(batchSize);
    setQuery("");
  };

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

      {expanded && nonArchived.length > 0 ? (
        <div
          role="tablist"
          aria-label={gt`Workspace views`}
          className="mt-1 grid grid-cols-3 gap-0.5 rounded-md bg-muted/60 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "inbox"}
            onClick={() => switchTab("inbox")}
            className={
              tab === "inbox"
                ? "flex cursor-pointer items-center justify-center gap-1 rounded-sm bg-background px-1.5 py-1 text-2xs font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                : "flex cursor-pointer items-center justify-center gap-1 rounded-sm px-1.5 py-1 text-2xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            }
          >
            <T>Needs you</T>
            {pending.length > 0 ? (
              <span className="tabular-nums opacity-75">{pending.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "active"}
            onClick={() => switchTab("active")}
            className={
              tab === "active"
                ? "flex cursor-pointer items-center justify-center gap-1 rounded-sm bg-background px-1.5 py-1 text-2xs font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                : "flex cursor-pointer items-center justify-center gap-1 rounded-sm px-1.5 py-1 text-2xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            }
          >
            <ActivityIcon className="size-3 shrink-0" aria-hidden />
            <T>Active</T>
            {activeThreads.length > 0 ? (
              <span className="tabular-nums opacity-75">{activeThreads.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "timeline"}
            onClick={() => switchTab("timeline")}
            className={
              tab === "timeline"
                ? "flex cursor-pointer items-center justify-center gap-1 rounded-sm bg-background px-1.5 py-1 text-2xs font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                : "flex cursor-pointer items-center justify-center gap-1 rounded-sm px-1.5 py-1 text-2xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            }
          >
            <Clock3Icon className="size-3 shrink-0" aria-hidden />
            <T>Timeline</T>
          </button>
        </div>
      ) : null}

      {expanded && sourceList.length > searchThreshold ? (
        <input
          type="search"
          aria-label={gt`Filter inbox`}
          placeholder={gt`Filter by chat, project or model`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(batchSize);
          }}
          className="my-1.5 w-full rounded-lg border border-border/80 bg-background/90 px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
        />
      ) : null}

      {expanded && sourceList.length > 0 && !requests.length ? (
        <p role="status" className="px-2 py-2.5 text-center text-xs text-muted-foreground">
          <T>No matching requests</T>
        </p>
      ) : null}

      {expanded && tab === "active" && sourceList.length === 0 ? (
        <p className="px-2 py-2.5 text-center text-xs text-muted-foreground">
          <T>No agents running right now</T>
        </p>
      ) : null}

      {expanded && visible.length > 0 ? (
        <div className="mt-1 flex max-h-64 flex-col gap-0.5 overflow-y-auto">
          {visible.map(({ thread, reason, running }, idx) => {
            const bucket =
              tab === "timeline" ? classifyTimeBucket(threadTimeMs(thread), nowMs) : null;
            const prevBucket =
              tab === "timeline" && idx > 0
                ? classifyTimeBucket(threadTimeMs(visible[idx - 1]!.thread), nowMs)
                : null;
            const showBucketHeader = bucket !== null && bucket !== prevBucket;
            const modelTag =
              tab === "timeline" ? shortModelName(thread.modelSelection?.model) : null;
            return (
              <div key={thread.environmentId + ":" + thread.id}>
                {showBucketHeader ? (
                  <p className="px-2 pt-2 pb-0.5 text-2xs font-semibold tracking-wider text-muted-foreground/80 uppercase">
                    {bucketLabels[bucket]}
                  </p>
                ) : null}
                <button
                  type="button"
                  data-elbo-inbox-item=""
                  onClick={() => onOpen(thread)}
                  className="block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="flex items-center gap-1.5 text-xs">
                    {reason ? (
                      <span
                        aria-hidden
                        className={
                          running
                            ? "size-1.5 shrink-0 rounded-full bg-primary"
                            : "size-1.5 shrink-0 rounded-full bg-warning"
                        }
                      />
                    ) : null}
                    <span className="truncate font-medium text-muted-foreground">
                      {projectTitle(thread) ?? quickChatLabel}
                    </span>
                    {reason ? (
                      <span
                        data-elbo-inbox-reason=""
                        className="ms-auto shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-2xs leading-none font-medium text-muted-foreground"
                      >
                        {reason}
                      </span>
                    ) : modelTag ? (
                      <span className="ms-auto max-w-28 truncate rounded-md bg-muted/70 px-1.5 py-0.5 text-2xs leading-none text-muted-foreground">
                        {modelTag}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 line-clamp-2 break-words text-sm text-foreground">
                    {thread.title}
                  </span>
                </button>
              </div>
            );
          })}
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
