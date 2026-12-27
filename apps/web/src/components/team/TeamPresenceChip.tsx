/**
 * team-layer: the presence chip in the chat header (team/UI_PLAN.md slice 1,
 * Option B's chip). Teammates' faces and whether the team state is current;
 * a click opens teammates' questions waiting for an answer ("Ask", slice 3d),
 * who is on what, whether your chats merge with their pushed branches
 * (MERGE_HELP_PLAN.md slice 1, a ring on the face for a clash) and the latest
 * handoff notes. Solo projects show nothing
 * here. Times are worded when drawn; nothing ticks.
 */
import {
  findProjectTeam,
  teammatesOf,
  teamMemberName,
} from "@t3tools/client-runtime/state/teamMarkers";
import { projectMergePairs } from "@t3tools/client-runtime/state/teamMerging";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { memo } from "react";

import { useTeamFeed } from "~/state/teamFeed";
import { teamRelativeTime } from "~/components/team/teamRelativeTime";

import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../ui/popover";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { TeamFace } from "./TeamHolderMarks";
import { MergePairList } from "./TeamMerging";
import { TeamAnswerForm, TeamQuestionText } from "./TeamQuestionCard";
import { seenText } from "./seenText";

/** What the chip says about the team state. */
export function syncLabel(sync: TeamFeedTeam["sync"]): { text: string; warn: boolean } {
  switch (sync.status) {
    case "synced":
      return { text: sync.unshared ? "sharing…" : "up to date", warn: false };
    case "offline":
      return { text: "offline", warn: true };
    case "notFresh":
      return { text: "not fresh", warn: true };
    case "solo":
      return { text: "on this computer", warn: false };
  }
}

const syncSentence = (sync: TeamFeedTeam["sync"]) => {
  const since = sync.readAt === null ? "" : ` Last read ${teamRelativeTime(sync.readAt)}.`;
  switch (sync.status) {
    case "synced":
      return sync.unshared
        ? "Up to date with the team. Your latest change is still being shared."
        : "Up to date with the team.";
    case "offline":
      return `The team's repo could not be reached; this is the last state seen.${since} Your changes are shared when it is back.`;
    case "notFresh":
      return `The team state could not be read just now; this is the last state read.${since}`;
    case "solo":
      return "Kept on this computer.";
  }
};

const MAX_FACES = 3;
const MAX_PATHS = 3;

export const TeamPresenceChip = memo(function TeamPresenceChip(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId | null;
}) {
  const teams = useTeamFeed(props.environmentId);
  const projectTeam = findProjectTeam(teams, props.projectId);
  const team = projectTeam?.team ?? null;
  const teammates = team === null ? [] : teammatesOf(team);
  // team-layer: merge checks with each teammate's pushed branches (MERGE_HELP_PLAN.md slice 1).
  const branchPairs =
    team === null
      ? []
      : projectMergePairs(team, props.projectId).filter((pair) => pair.other._tag === "branch");
  // Solo: no faces, no empty team UI.
  if (team === null || team.solo) return null;
  const label = syncLabel(team.sync);
  // "Up to date" beside a chat whose changes are not shared yet reads as a contradiction, so the
  // chip only speaks up when there is something to say.
  const saysState = label.warn || team.sync.unshared || teammates.length === 0;
  const questions = team.questions ?? [];
  const names = (memberId: string) => teamMemberName(team, memberId);
  // team-layer: fixes of clashes with this teammate's branch (MERGE_HELP_PLAN.md section 5).
  const fixesWith = (memberId: string) =>
    team.merging?.fixes?.filter(
      (fix) =>
        fix.projectId === props.projectId &&
        fix.other._tag === "branch" &&
        fix.other.memberId === memberId,
    ) ?? [];
  const pairsWith = (memberId: string) =>
    branchPairs.filter((pair) => pair.other._tag === "branch" && pair.other.memberId === memberId);
  const clashes = branchPairs.filter((pair) => pair.status === "clash").length;

  return (
    <Popover>
      {/* team-layer: the teammates' names on hover (the faces alone are initials). */}
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <button
                  type="button"
                  data-team-presence
                  aria-label={`Team ${team.name}: ${teammates.length} ${teammates.length === 1 ? "teammate" : "teammates"}, ${label.text}`}
                  className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border/70 px-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                />
              }
            />
          }
        >
          {teammates.length > 0 ? (
            <span className="flex items-center -space-x-1">
              {teammates.slice(0, MAX_FACES).map((teammate) => (
                <TeamFace
                  key={teammate.member.memberId}
                  initials={teammate.initials}
                  hue={teammate.hue}
                  className={
                    pairsWith(teammate.member.memberId).some((pair) => pair.status === "clash")
                      ? "ring-1 ring-warning"
                      : "ring-1 ring-background"
                  }
                />
              ))}
              {teammates.length > MAX_FACES ? (
                <span className="pl-1.5 text-3xs">+{teammates.length - MAX_FACES}</span>
              ) : null}
            </span>
          ) : null}
          {saysState ? (
            <span className="flex items-center gap-1">
              {label.warn ? (
                <span aria-hidden className="size-1.5 rounded-full bg-warning" />
              ) : null}
              {teammates.length === 0 && !label.warn ? "Team" : label.text}
            </span>
          ) : null}
          {questions.length > 0 ? (
            <span className="font-medium text-warning-foreground">
              · {questions.length} {questions.length === 1 ? "question" : "questions"}
            </span>
          ) : null}
          {clashes > 0 ? (
            <span className="font-medium text-warning-foreground">
              · {clashes} {clashes === 1 ? "clash" : "clashes"}
            </span>
          ) : null}
        </TooltipTrigger>
        <TooltipPopup side="bottom">
          {teammates.length > 0
            ? teammates.map((teammate) => teammate.member.displayName).join(", ")
            : team.name}
        </TooltipPopup>
      </Tooltip>
      <PopoverPopup side="bottom" align="end" width="md" padding="compact">
        <PopoverTitle>{team.name}</PopoverTitle>
        <p className="mt-0.5 text-xs text-muted-foreground">{syncSentence(team.sync)}</p>

        {questions.length > 0 ? (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-warning/32 bg-warning-surface p-2 text-xs">
            <div className="text-2xs font-medium text-muted-foreground">Questions for you</div>
            {questions.map((question) => (
              <div key={question.questionId} className="flex flex-col gap-1.5">
                <div>
                  <TeamQuestionText
                    name={names(question.from)}
                    paths={question.paths}
                    text={question.text}
                    askedAt={question.askedAt}
                  />
                </div>
                <TeamAnswerForm
                  environmentId={props.environmentId}
                  teamId={team.teamId}
                  questionId={question.questionId}
                />
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-3 flex flex-col gap-2.5">
          {teammates.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No teammates yet. Invite someone from the Team page.
            </p>
          ) : (
            teammates.map((teammate) => {
              const paths = [...new Set(teammate.claims.flatMap((claim) => claim.paths))];
              const merges = pairsWith(teammate.member.memberId);
              return (
                <div key={teammate.member.memberId} className="flex items-start gap-2">
                  <TeamFace
                    initials={teammate.initials}
                    hue={teammate.hue}
                    size="md"
                    {...(merges.some((pair) => pair.status === "clash")
                      ? { className: "ring-2 ring-warning" }
                      : {})}
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium text-foreground">
                        {teammate.member.displayName}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {seenText(teammate.member.lastSeenAt)}
                      </span>
                    </div>
                    {teammate.tasks.map((task) => (
                      <div key={task.taskId} className="truncate text-muted-foreground">
                        {task.title}
                      </div>
                    ))}
                    <div className="truncate text-2xs text-muted-foreground">
                      {paths.length === 0
                        ? "not working on anything now"
                        : `working on ${paths.slice(0, MAX_PATHS).join(", ")}${
                            paths.length > MAX_PATHS ? ` +${paths.length - MAX_PATHS}` : ""
                          }`}
                    </div>
                    {merges.length > 0 || fixesWith(teammate.member.memberId).length > 0 ? (
                      <div className="mt-1">
                        <MergePairList
                          environmentId={props.environmentId}
                          team={team}
                          pairs={merges}
                          fixes={fixesWith(teammate.member.memberId)}
                          pathPrefix={projectTeam?.pathPrefix ?? ""}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {team.handoffs.length > 0 ? (
          <div className="mt-3 border-t border-border/60 pt-2">
            <div className="mb-1 text-2xs font-medium text-muted-foreground">Latest handoffs</div>
            {team.handoffs.map((note) => (
              <div key={note.handoffId} className="py-0.5 text-xs">
                <span className="font-medium text-foreground">{names(note.memberId)}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {teamRelativeTime(note.createdAt)}:{" "}
                </span>
                <span className="text-foreground/90">{note.headline}</span>
              </div>
            ))}
          </div>
        ) : null}
      </PopoverPopup>
    </Popover>
  );
});
