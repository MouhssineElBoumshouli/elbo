// team-layer: the warning card's three choices, each with one plain line, and one marked
// Suggested, on top (teamChoiceAdvice: Wait while the other chat works, Go anyway once it sat idle).
import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";
import type { TeamChoiceCard as TeamChoiceCardData } from "@t3tools/client-runtime/work-log/team-cards";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamChooseAction } from "@t3tools/contracts/teamChoice";
import {
  type TeamHolderActivity,
  teamChoiceAdvice,
  teamChoiceLines,
} from "@t3tools/shared/teamChoiceAdvice";
import { useNavigate } from "@tanstack/react-router";

import { Button } from "~/components/ui/button";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useQuietThreadShells } from "~/state/entities";
import { useTeamFeed } from "~/state/teamFeed";

const latest = (...times: ReadonlyArray<string | null | undefined>) => {
  const parsed = times.map((time) => Date.parse(time ?? "")).filter(Number.isFinite);
  return parsed.length === 0 ? null : Math.max(...parsed);
};

/** Each holder's activity, and the user's own chats that hold the files (for "Open it"). */
export function useTeamHolders(card: TeamChoiceCardData, environmentId: EnvironmentId) {
  const shells = useQuietThreadShells();
  const hasMember = card.files.some((file) => file.holders.some((h) => h.kind === "member"));
  const teams = useTeamFeed(hasMember ? environmentId : null);
  const seen = new Set<string>();
  const activity: TeamHolderActivity[] = [];
  const ownChats: Array<{
    readonly environmentId: EnvironmentId;
    readonly threadId: string;
    readonly title: string;
  }> = [];
  for (const holder of card.files.flatMap((file) => file.holders)) {
    if (holder.kind === "member") {
      if (seen.has(`member:${holder.memberId}`)) continue;
      seen.add(`member:${holder.memberId}`);
      const member = teams
        .flatMap((team) => team.members)
        .find((entry) => entry.memberId === holder.memberId);
      // Seen in the app, or a newer claim on files: either means they were at work then.
      const claims = teams
        .flatMap((team) => team.claims)
        .filter((claim) => claim.memberId === holder.memberId);
      activity.push({
        working: false,
        lastActiveAt: latest(member?.lastSeenAt, ...claims.map((claim) => claim.claimedAt)),
      });
      continue;
    }
    const { environmentId: env, threadId } = holder.thread;
    if (seen.has(`chat:${env}/${threadId}`)) continue;
    seen.add(`chat:${env}/${threadId}`);
    const shell = shells.find((entry) => entry.environmentId === env && entry.id === threadId);
    activity.push({
      working: threadRuntimeIsActive(shell?.runtime),
      lastActiveAt:
        shell === undefined
          ? null
          : latest(
              shell.latestRun?.completedAt,
              shell.latestRun?.startedAt,
              shell.latestUserMessageAt,
            ),
    });
    ownChats.push({ environmentId: env, threadId, title: shell?.title ?? "" });
  }
  return { activity, ownChats };
}

/** "Your other chat "Fix login" is editing", with Open it; null when a teammate holds the files. */
export function TeamOwnChatTitle(props: {
  readonly ownChats: ReturnType<typeof useTeamHolders>["ownChats"];
  readonly rest: string;
}) {
  const navigate = useNavigate();
  const [first] = props.ownChats;
  if (first === undefined) return null;
  const open = () =>
    void navigate({
      to: "/$environmentId/$threadId",
      params: { environmentId: first.environmentId, threadId: first.threadId },
    });
  return (
    <p className="font-medium text-foreground">
      {props.ownChats.length === 1
        ? `Your other chat "${first.title || "Untitled"}" is editing ${props.rest}`
        : `Your other chats ("${first.title || "Untitled"}" and ${props.ownChats.length - 1} more) are editing ${props.rest}`}{" "}
      <button
        type="button"
        className="font-normal text-primary underline-offset-2 hover:underline"
        onClick={open}
      >
        Open it
      </button>
    </p>
  );
}

export function TeamChoiceOptions(props: {
  readonly activity: ReadonlyArray<TeamHolderActivity>;
  /** Who holds the files, for the idle line: "Sara", "That chat". */
  readonly who: string;
  readonly waitLabel: string;
  readonly pending: TeamChooseAction | null;
  readonly onChoose: (choice: TeamChooseAction) => void;
}) {
  const nowMinute = useNowMinute();
  const advice = teamChoiceAdvice(props.activity, Date.parse(`${nowMinute}:00Z`));
  const lines = teamChoiceLines(advice, props.who);
  const options = [
    { choice: "wait", label: props.waitLabel, button: "Wait", line: lines.wait },
    {
      choice: "anotherWay",
      label: "Find another way",
      button: "Find another way",
      line: lines.anotherWay,
    },
    { choice: "goAnyway", label: "Go anyway", button: "Go anyway", line: lines.goAnyway },
  ] as const;
  const suggestedFirst = options.toSorted(
    (a, b) => Number(b.choice === advice.choice) - Number(a.choice === advice.choice),
  );
  return (
    <ul className="divide-y divide-border" data-team-choice-options>
      {suggestedFirst.map((option) => (
        <li key={option.choice} className="flex items-center gap-4 px-4 py-2.5">
          <div className="min-w-0 grow">
            <p className="text-sm font-medium text-foreground">
              {option.label}
              {advice.choice === option.choice ? (
                <span className="ms-2 text-xs font-normal text-muted-foreground">Suggested</span>
              ) : null}
            </p>
            <p className="text-muted-foreground">{option.line}</p>
          </div>
          <Button
            size="compact"
            variant={advice.choice === option.choice ? "default" : "outline"}
            disabled={props.pending !== null}
            onClick={() => props.onChoose(option.choice)}
          >
            {props.pending === option.choice ? "Sending…" : option.button}
          </Button>
        </li>
      ))}
    </ul>
  );
}
