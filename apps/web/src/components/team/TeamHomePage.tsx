/**
 * team-layer: the Team home / Today workspace overview (team/UI_PLAN.md slice 4).
 * Studio-grade command center: header with 1-click project switcher, status metrics strip,
 * active & recent chats, and clean two-column collaboration cards.
 */
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import {
  buildCatchUp,
  claimPathsInProject,
  type TeamHomeChat,
} from "@t3tools/client-runtime/state/teamHome";
import {
  findProjectTeam,
  holderHue,
  holderInitials,
  teamMemberName,
  threadHolders,
} from "@t3tools/client-runtime/state/teamMarkers";
import {
  type EnvironmentThreadShell,
  threadRuntimeIsActive,
} from "@t3tools/client-runtime/state/models";
import type {
  EnvironmentId,
  ProjectId,
  TeamFeedTeam,
  TeamMember,
  TeamTask,
} from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  BellDotIcon,
  BookMarkedIcon,
  FolderGit2Icon,
  HouseIcon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { isElectron } from "~/env";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { getLocalStorageItem, setLocalStorageItem } from "~/hooks/useLocalStorage";
import { useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";
import { useProject, useProjects, useThreadShellsForProjectRefs } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { teamAwaitsUser, useTeamFeed, useTeamThreadCardsByThread } from "~/state/teamFeed";
import { formatDayAwareTimestamp, formatRelativeTimeLabel } from "~/timestampFormat";

import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { SidebarInset } from "../ui/sidebar";
import { WorkspacePageContainer } from "../WorkspacePageContainer";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { SkillsManagerDialog } from "../skills/SkillsManagerDialog";
import { TeamFace } from "./TeamHolderMarks";
import { TeamMergingList } from "./TeamMerging";
import { TeamNotes } from "./TeamNotes";
import { TeamVersionDone } from "./TeamVersionDone";
import { InviteTeammate } from "./onboarding/InviteTeammate";
import { MakeTeamProject } from "./onboarding/MakeTeamProject";
import { TeamLatestBanner } from "./onboarding/TeamLatestBanner";
import { syncLabel } from "./TeamPresenceChip";
import { teamPullRequestSearch } from "./teamPullRequests";

const MAX_PATHS = 3;
const MAX_RECENT_CHATS = 6;
const TASK_STATUS: Record<TeamTask["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  in_review: "In review",
  done: "Done",
};

const lastVisitKey = (environmentId: EnvironmentId, projectId: ProjectId) =>
  `t3code:team-home:last-visit:v1:${environmentId}:${projectId}`;

/** The previous visit to this project's page, read once; this visit is saved for the next. */
function useLastVisit(environmentId: EnvironmentId, projectId: ProjectId) {
  const key = lastVisitKey(environmentId, projectId);
  const [visit] = useState(() => {
    const now = new Date().toISOString();
    try {
      return { now, last: getLocalStorageItem(key, Schema.String) };
    } catch {
      return { now, last: null };
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- records this visit in localStorage for the next one's "since" line.
  useEffect(() => {
    try {
      setLocalStorageItem(key, visit.now, Schema.String);
    } catch {
      // A blocked storage only costs the next visit its "since" line.
    }
  }, [key, visit.now]);
  return visit;
}

const pathList = (paths: ReadonlyArray<string>) =>
  paths.length === 0
    ? null
    : `${paths.slice(0, MAX_PATHS).join(", ")}${paths.length > MAX_PATHS ? ` +${paths.length - MAX_PATHS}` : ""}`;

function threadActivityMs(shell: EnvironmentThreadShell): number {
  const raw = shell.latestRun?.completedAt ?? shell.updatedAt ?? shell.createdAt;
  const parsed = typeof raw === "string" ? Date.parse(raw) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function Section(props: {
  readonly title: string;
  readonly aside?: string;
  readonly action?: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/75 bg-card/55 p-4">
      <div className="flex items-center gap-2">
        <h2 className="grow text-sm font-medium tracking-tight text-foreground">{props.title}</h2>
        {props.aside ? (
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {props.aside}
          </span>
        ) : null}
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

function MetricCard(props: {
  readonly label: string;
  readonly value: string | number;
  readonly detail: string;
  readonly tone?: "default" | "active" | "warning";
  readonly icon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl border bg-card/55 px-3.5 py-3",
        props.tone === "warning"
          ? "border-warning/40 bg-warning/5"
          : props.tone === "active"
            ? "border-primary/35 bg-primary/5"
            : "border-border/75",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{props.label}</span>
        {props.icon}
      </div>
      <div className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
        {props.value}
      </div>
      <div className="truncate text-2xs text-muted-foreground">{props.detail}</div>
    </div>
  );
}

function Muted(props: { readonly children: React.ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{props.children}</p>;
}

/** Notes for the team, or to future you (UI_PLAN.md slice 4, part 2). */
function NotesSection(props: {
  readonly environmentId: EnvironmentId;
  readonly team: TeamFeedTeam | null;
  readonly pathPrefix: string;
}) {
  return (
    <Section title="Notes">
      {props.team === null ? (
        <Muted>Notes appear once this project&apos;s workspace state is initialized.</Muted>
      ) : (
        <TeamNotes
          environmentId={props.environmentId}
          team={props.team}
          pathPrefix={props.pathPrefix}
        />
      )}
    </Section>
  );
}

export function TeamHomePage(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const { environmentId, projectId } = props;
  const navigate = useNavigate();
  const handleNewThread = useNewThreadHandler();
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const environment = useEnvironment(environmentId);
  const scratchRoot = environment?.serverConfig?.scratchWorkspaceRoot ?? null;
  const project = useProject({ environmentId, projectId });
  const allProjects = useProjects();
  const envProjects = allProjects.filter(
    (entry) => entry.environmentId === environmentId && entry.archivedAt === null,
  );
  const realProjects = envProjects.filter((entry) => !isScratchProject(entry, scratchRoot));
  const currentIsScratch = project !== null && isScratchProject(project, scratchRoot);
  const [skillsOpen, setSkillsOpen] = useState(false);

  const teams = useTeamFeed(environmentId);
  const projectTeam = findProjectTeam(teams, projectId);
  const team = projectTeam?.team ?? null;
  const pathPrefix = projectTeam?.pathPrefix ?? "";
  const solo = team === null || team.solo;

  const projectRefs = [{ environmentId, projectId }];
  const shells = useThreadShellsForProjectRefs(projectRefs);
  const cardsByThread = useTeamThreadCardsByThread(environmentId);
  const chats = shells
    .filter((shell) => shell.archivedAt === null)
    .map((shell) => ({
      shell,
      chat: {
        key: `${shell.environmentId}/${shell.id}`,
        title: shell.title,
        working: threadRuntimeIsActive(shell.runtime),
        awaitsYou:
          shell.hasPendingApprovals ||
          shell.hasPendingUserInput ||
          teamAwaitsUser(cardsByThread.get(shell.id), shell.latestRun?.runId ?? null),
        completedAt: shell.latestRun?.completedAt ?? null,
      } satisfies TeamHomeChat,
    }));

  const visit = useLastVisit(environmentId, projectId);
  const catchUp = buildCatchUp({
    team,
    projectId,
    pathPrefix,
    chats: chats.map((entry) => entry.chat),
    lastVisitAt: visit.last,
    now: visit.now,
  });

  const openChat = (threadId: string) =>
    void navigate({ to: "/$environmentId/$threadId", params: { environmentId, threadId } });

  const switchProject = (nextProjectId: ProjectId) =>
    void navigate({ to: "/team", search: { environmentId, projectId: nextProjectId } });

  const startNewChat = () =>
    void handleNewThread({ environmentId, projectId }, { branch: null, worktreePath: null });

  const activeCount = chats.filter((entry) => entry.chat.working).length;
  const awaitingCount = chats.filter((entry) => entry.chat.awaitsYou).length;
  const openTasksCount = team?.tasks.filter((task) => task.status !== "done").length ?? 0;

  const title = solo ? "Today" : "Team home";
  const sync = team === null ? null : syncLabel(team.sync);

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none isolate">
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground"
        data-team-map=""
      >
        <WorkspacePageHeader electron={isElectron}>
          <div className="flex w-full items-center gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              {solo ? <HouseIcon className="size-4" /> : <UsersIcon className="size-4" />}
              {title}
            </span>
            <span className="grow" />
            {solo ? null : (
              <Button
                size="compact"
                variant="ghost"
                onClick={() =>
                  void navigate({
                    to: "/pull-requests",
                    search: teamPullRequestSearch({ environmentId, projectId }),
                  })
                }
              >
                <PullRequestGlyph.pullRequest className="size-3.5" />
                Pull requests
              </Button>
            )}
            <Button size="compact" variant="ghost" onClick={() => setSkillsOpen(true)}>
              <BookMarkedIcon className="size-3.5" />
              Skills
            </Button>
            <Button size="compact" variant="ghost" onClick={() => void navigate({ to: "/join" })}>
              <UserPlusIcon className="size-3.5" />
              Join a team
            </Button>
            <Button size="compact" variant="outline" onClick={startNewChat}>
              <MessageSquarePlusIcon className="size-3.5" />
              New chat
            </Button>
          </div>
        </WorkspacePageHeader>
        <SkillsManagerDialog
          open={skillsOpen}
          onOpenChange={setSkillsOpen}
          environmentId={environmentId}
          projectId={currentIsScratch ? null : projectId}
        />

        <ScrollArea className="min-h-0 flex-1">
          <WorkspacePageContainer width="wide" data-team-home={solo ? "solo" : "team"}>
            {/* Studio header + inline project switcher */}
            <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-semibold tracking-tight">
                    {solo ? (project?.title ?? "Today") : (team?.name ?? project?.title)}
                  </h1>
                  {solo ? (
                    <Badge variant="outline">Solo workspace</Badge>
                  ) : sync ? (
                    <Badge variant={sync.warn ? "warning" : "success"}>{sync.text}</Badge>
                  ) : null}
                </div>
                {project?.workspaceRoot ? (
                  <p className="truncate font-mono text-2xs text-muted-foreground">
                    {project.workspaceRoot}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {envProjects.length > 1 ? (
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FolderGit2Icon className="size-3.5 shrink-0" aria-hidden />
                    <span className="sr-only">Switch project</span>
                    <select
                      aria-label="Switch project"
                      value={projectId}
                      onChange={(event) => switchProject(event.target.value as ProjectId)}
                      className="h-7 max-w-56 cursor-pointer rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40"
                    >
                      {realProjects.map((entry) => {
                        const entryTeam = findProjectTeam(teams, entry.id)?.team;
                        const label =
                          entryTeam && !entryTeam.solo ? `${entry.title} (Team)` : entry.title;
                        return (
                          <option key={entry.id} value={entry.id}>
                            {label}
                          </option>
                        );
                      })}
                      {envProjects
                        .filter((entry) => isScratchProject(entry, scratchRoot))
                        .map((entry) => (
                          <option key={entry.id} value={entry.id}>
                            {entry.title} (Scratch)
                          </option>
                        ))}
                    </select>
                  </label>
                ) : null}
                {solo && !currentIsScratch ? (
                  <MakeTeamProject
                    environmentId={environmentId}
                    projectId={projectId}
                    projectTitle={project?.title}
                    variant="default"
                    size="compact"
                  />
                ) : null}
              </div>
            </div>

            {currentIsScratch ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/8 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    You&apos;re viewing &ldquo;No project&rdquo; (temporary scratch chats)
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Pick a real project folder above to track team state, file claims, or share it
                    on GitHub.
                  </p>
                </div>
                {realProjects[0] ? (
                  <Button
                    size="compact"
                    variant="outline"
                    onClick={() => switchProject(realProjects[0]!.id)}
                  >
                    Open {realProjects[0].title}
                  </Button>
                ) : null}
              </div>
            ) : null}

            <TeamVersionDone environmentId={environmentId} projectId={projectId} />
            {solo ? null : <TeamLatestBanner environmentId={environmentId} projectId={projectId} />}

            {/* Compact 4-KPI workspace status strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MetricCard
                label="Running now"
                value={activeCount}
                detail={activeCount === 1 ? "1 active agent turn" : `${activeCount} active turns`}
                tone={activeCount > 0 ? "active" : "default"}
                icon={<ActivityIcon className="size-3.5 text-primary" aria-hidden />}
              />
              <MetricCard
                label="Needs you"
                value={awaitingCount}
                detail={awaitingCount > 0 ? "Approvals or input waiting" : "All clear right now"}
                tone={awaitingCount > 0 ? "warning" : "default"}
                icon={<BellDotIcon className="size-3.5 text-warning" aria-hidden />}
              />
              <MetricCard
                label={solo ? "Project chats" : "Open tasks"}
                value={solo ? chats.length : openTasksCount}
                detail={
                  solo
                    ? chats.length === 1
                      ? "1 active thread"
                      : `${chats.length} total threads`
                    : `${team?.members.length ?? 1} team member${(team?.members.length ?? 1) === 1 ? "" : "s"}`
                }
                icon={<MessageSquareIcon className="size-3.5 text-muted-foreground" aria-hidden />}
              />
              <MetricCard
                label="Sync & mode"
                value={solo ? "Local" : (sync?.text ?? "Synced")}
                detail={
                  solo
                    ? "Private to this computer"
                    : `${team?.claims.length ?? 0} active file claim${(team?.claims.length ?? 0) === 1 ? "" : "s"}`
                }
                icon={<UsersIcon className="size-3.5 text-muted-foreground" aria-hidden />}
              />
            </div>

            {/* Catch-up banner (only show bullets when there's actually something new) */}
            {catchUp.sentences.length > 0 ? (
              <div
                data-team-catch-up
                className="rounded-xl border border-border/75 bg-card/55 px-4 py-3 text-xs"
              >
                <span className="font-medium text-foreground">
                  {catchUp.firstVisit
                    ? "In the last day"
                    : `Since ${formatDayAwareTimestamp(catchUp.since, timestampFormat, Date.parse(visit.now))}`}
                </span>
                <ul className="mt-1.5 list-disc space-y-1 ps-5 text-muted-foreground">
                  {catchUp.sentences.map((sentence) => (
                    <li key={sentence}>{sentence}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Primary activity: Team members (team) or Active & Recent Chats (solo) */}
            {solo ? (
              <Section
                title="Workspace chats"
                aside={`${chats.length} total`}
                action={
                  <Button size="xs" variant="ghost" onClick={startNewChat}>
                    New chat
                  </Button>
                }
              >
                <SoloChats chats={chats} team={team} pathPrefix={pathPrefix} openChat={openChat} />
              </Section>
            ) : (
              <Section title="Team right now" aside={`${team.members.length} members`}>
                <TeamPeople team={team} pathPrefix={pathPrefix} />
              </Section>
            )}

            {team === null ? null : (
              <Section title="Merging & branches">
                <TeamMergingList
                  environmentId={environmentId}
                  team={team}
                  projectId={projectId}
                  pathPrefix={pathPrefix}
                />
              </Section>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {solo ? null : <TeamTasks team={team} />}
              {solo ? null : <TeamHandoffs team={team} />}
              <NotesSection environmentId={environmentId} team={team} pathPrefix={pathPrefix} />
              {solo ? (
                <MakeTeamSection
                  environmentId={environmentId}
                  projectId={projectId}
                  projectTitle={project?.title}
                  isScratch={currentIsScratch}
                  onJoinTeam={() => void navigate({ to: "/join" })}
                />
              ) : (
                <Section title="Invite a teammate">
                  <InviteTeammate environmentId={environmentId} projectId={projectId} />
                </Section>
              )}
            </div>
          </WorkspacePageContainer>
        </ScrollArea>
      </div>
    </SidebarInset>
  );
}

const memberName = teamMemberName;

function TeamPeople(props: { readonly team: TeamFeedTeam; readonly pathPrefix: string }) {
  const { team } = props;
  // You first, then teammates by who was around last.
  const people = [...team.members].sort((a, b) =>
    a.memberId === team.me
      ? -1
      : b.memberId === team.me
        ? 1
        : Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt),
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((member) => (
        <PersonCard
          key={member.memberId}
          team={team}
          member={member}
          pathPrefix={props.pathPrefix}
        />
      ))}
    </div>
  );
}

function PersonCard(props: {
  readonly team: TeamFeedTeam;
  readonly member: TeamMember;
  readonly pathPrefix: string;
}) {
  const { team, member } = props;
  const isMe = member.memberId === team.me;
  const claims = team.claims.filter((claim) => claim.memberId === member.memberId);
  const paths = [
    ...new Set(claims.flatMap((claim) => claimPathsInProject(claim, props.pathPrefix))),
  ];
  const notes = claims.flatMap((claim) => (claim.note === null ? [] : [claim.note]));
  const tasks = team.tasks.filter(
    (task) => task.ownerMemberId === member.memberId && task.status !== "todo",
  );
  const ownBranch = claims.some((claim) => claim.branch !== undefined);
  const latest = team.handoffs.find((handoff) => handoff.memberId === member.memberId);
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-lg border bg-background/70 p-3 text-xs",
        ownBranch ? "border-warning/40" : "border-border/70",
      )}
    >
      <div className="flex items-center gap-2">
        <TeamFace
          initials={holderInitials(member.displayName)}
          hue={holderHue(`member:${member.memberId}`)}
          size="md"
        />
        <span className="grow truncate text-sm font-medium">
          {teamMemberName(team, member.memberId)}
        </span>
        {isMe ? (
          <Badge variant="outline">You</Badge>
        ) : (
          <span className="shrink-0 text-2xs text-muted-foreground">
            seen {formatRelativeTimeLabel(member.lastSeenAt)}
          </span>
        )}
      </div>
      {tasks.map((task) => (
        <div key={task.taskId} className="truncate">
          {task.title} <span className="text-muted-foreground">· {TASK_STATUS[task.status]}</span>
        </div>
      ))}
      {notes.length > 0 ? <div className="truncate text-muted-foreground">{notes[0]}</div> : null}
      <div className="truncate font-mono text-2xs text-muted-foreground">
        {pathList(paths) === null ? "No claimed files" : `Working on ${pathList(paths)}`}
      </div>
      {ownBranch ? <div className="text-warning-foreground">Own branch, not merged yet</div> : null}
      {latest ? (
        <div className="truncate text-muted-foreground">
          Handoff {formatRelativeTimeLabel(latest.createdAt)}: {latest.headline}
        </div>
      ) : null}
    </div>
  );
}

function TeamTasks(props: { readonly team: TeamFeedTeam }) {
  const { team } = props;
  return (
    <Section title="Tasks" aside={`${team.tasks.length} open`}>
      {team.tasks.length === 0 ? (
        <Muted>No open tasks yet. Agents track work automatically with team_task.</Muted>
      ) : (
        <ul className="flex flex-col gap-1.5 text-xs">
          {team.tasks.map((task) => (
            <li
              key={task.taskId}
              className="flex items-baseline gap-2 rounded-md bg-muted/35 px-2.5 py-1.5"
            >
              <span className="min-w-0 grow truncate font-medium text-foreground">
                {task.title}
              </span>
              <span className="shrink-0 text-2xs text-muted-foreground">
                {TASK_STATUS[task.status]}
                {task.ownerMemberId === null ? "" : ` · ${memberName(team, task.ownerMemberId)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function TeamHandoffs(props: { readonly team: TeamFeedTeam }) {
  const { team } = props;
  return (
    <Section title="Recent handoffs">
      {team.handoffs.length === 0 ? (
        <Muted>No handoffs yet. Finished chats leave a concise handoff here for teammates.</Muted>
      ) : (
        <ul className="flex flex-col gap-2 text-xs">
          {team.handoffs.map((handoff) => (
            <li key={handoff.handoffId} className="rounded-md bg-muted/35 px-2.5 py-2">
              <span className="font-medium text-foreground">
                {memberName(team, handoff.memberId)}
              </span>
              <span className="text-muted-foreground">
                {" "}
                · {formatRelativeTimeLabel(handoff.createdAt)}:{" "}
              </span>
              <span className="text-foreground/90">{handoff.headline}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function SoloChats(props: {
  readonly chats: ReadonlyArray<{
    readonly shell: EnvironmentThreadShell;
    readonly chat: TeamHomeChat;
  }>;
  readonly team: TeamFeedTeam | null;
  readonly pathPrefix: string;
  readonly openChat: (threadId: string) => void;
}) {
  const { team } = props;
  const titles = new Map(props.chats.map((entry) => [entry.chat.key, entry.chat.title]));
  // Sort priority: waiting for you -> actively running -> most recently active.
  const sorted = [...props.chats].sort((a, b) => {
    const score = (entry: (typeof props.chats)[number]) =>
      entry.chat.awaitsYou ? 2 : entry.chat.working ? 1 : 0;
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return threadActivityMs(b.shell) - threadActivityMs(a.shell);
  });
  const shown = sorted.slice(0, MAX_RECENT_CHATS);

  if (shown.length === 0) {
    return (
      <Muted>
        No chats in this project yet. Click New chat in the header to start your first conversation.
      </Muted>
    );
  }
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map(({ shell, chat }) => {
        const claims =
          team?.claims.filter(
            (claim) => `${claim.thread.environmentId}/${claim.thread.threadId}` === chat.key,
          ) ?? [];
        const paths = [
          ...new Set(claims.flatMap((claim) => claimPathsInProject(claim, props.pathPrefix))),
        ];
        const overlaps =
          team === null
            ? []
            : threadHolders(team, {
                environmentId: shell.environmentId,
                threadId: shell.id,
              }).flatMap((holder) =>
                holder.kind === "chat"
                  ? [titles.get(`${holder.environmentId}/${holder.threadId}`) ?? "another chat"]
                  : [],
              );
        const status = chat.awaitsYou ? "Waiting for you" : chat.working ? "Running" : "Recent";
        const updatedLabel = shell.updatedAt ? formatRelativeTimeLabel(shell.updatedAt) : null;
        return (
          <button
            key={chat.key}
            type="button"
            onClick={() => props.openChat(shell.id)}
            className={cn(
              "group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-lg border bg-background/75 p-3 text-left text-xs transition-colors hover:border-border hover:bg-accent/55 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              overlaps.length > 0 || chat.awaitsYou
                ? "border-warning/45"
                : chat.working
                  ? "border-primary/40"
                  : "border-border/70",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  chat.awaitsYou
                    ? "bg-warning"
                    : chat.working
                      ? "bg-primary"
                      : "bg-muted-foreground/35",
                )}
              />
              <span className="grow truncate text-sm font-medium text-foreground">
                {chat.title}
              </span>
              <ArrowUpRightIcon
                className="size-3.5 shrink-0 text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-2xs text-muted-foreground">
              <span
                className={cn(
                  "font-medium",
                  chat.awaitsYou
                    ? "text-warning-foreground"
                    : chat.working
                      ? "text-primary"
                      : "text-muted-foreground",
                )}
              >
                {status}
              </span>
              {updatedLabel ? <span className="tabular-nums">{updatedLabel}</span> : null}
            </div>
            {pathList(paths) !== null ? (
              <div className="truncate font-mono text-2xs text-muted-foreground">
                {pathList(paths)}
              </div>
            ) : null}
            {overlaps.length > 0 ? (
              <div className="truncate text-warning-foreground">
                Overlaps {overlaps.map((entry) => `"${entry}"`).join(", ")}
              </div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Solo: turn the project into a team project or join an existing team. */
function MakeTeamSection(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly projectTitle?: string | undefined;
  readonly isScratch: boolean;
  readonly onJoinTeam: () => void;
}) {
  return (
    <Section title="Team collaboration">
      <Muted>
        {props.isScratch
          ? "Switch to a real project folder to share file claims, tasks, notes and handoffs with teammates via a private GitHub repo."
          : "Share live file claims, tasks, notes and handoffs with teammates through a private GitHub repo. Nothing is shared until you confirm."}
      </Muted>
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {props.isScratch ? null : (
          <MakeTeamProject
            environmentId={props.environmentId}
            projectId={props.projectId}
            projectTitle={props.projectTitle}
          />
        )}
        <Button size="compact" variant="ghost" onClick={props.onJoinTeam}>
          <UserPlusIcon className="size-3.5" />
          Join an existing team
        </Button>
      </div>
    </Section>
  );
}
