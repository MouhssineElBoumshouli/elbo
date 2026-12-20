/**
 * team-layer: the Team home / Today workspace overview (team/UI_PLAN.md slice 4).
 * Studio-grade command center: header with 1-click project switcher, status metrics strip,
 * active & recent chats, and clean two-column collaboration cards.
 */
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import { buildCatchUp, type TeamHomeChat } from "@t3tools/client-runtime/state/teamHome";
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ProjectId, TeamFeedTeam } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import {
  ActivityIcon,
  BellDotIcon,
  BookMarkedIcon,
  FolderGit2Icon,
  HouseIcon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useClientSettings } from "~/hooks/useSettings";
import { useProject, useProjects, useThreadShellsForProjectRefs } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { teamAwaitsUser, useTeamFeed, useTeamThreadCardsByThread } from "~/state/teamFeed";
import { formatDayAwareTimestamp } from "~/timestampFormat";

import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { SidebarInset } from "../ui/sidebar";
import { WorkspacePageContainer } from "../WorkspacePageContainer";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { SkillsManagerDialog } from "../skills/SkillsManagerDialog";
import { TeamTaskBoard } from "./board/TeamTaskBoard";
import { TeamHandoffs } from "./TeamHandoffs";
import { MetricCard, Muted, Section } from "./TeamHomeParts";
import { MakeTeamSection, SoloChats } from "./TeamHomeSolo";
import { TeamNeedsYou } from "./TeamNeedsYou";
import { TeamPeople } from "./TeamPeople";
import { TeamMergingList } from "./TeamMerging";
import { TeamNotes } from "./TeamNotes";
import { TeamVersionDone } from "./TeamVersionDone";
import { InviteTeammate } from "./onboarding/InviteTeammate";
import { MakeTeamProject } from "./onboarding/MakeTeamProject";
import { TeamLatestBanner } from "./onboarding/TeamLatestBanner";
import { syncLabel } from "./TeamPresenceChip";
import { teamPullRequestSearch } from "./teamPullRequests";
import { useLastVisit } from "./useLastVisit";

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

  const openPullRequests = () =>
    void navigate({
      to: "/pull-requests",
      search: teamPullRequestSearch({ environmentId, projectId }),
    });

  const switchProject = (nextProjectId: ProjectId) =>
    void navigate({ to: "/team", search: { environmentId, projectId: nextProjectId } });

  const startNewChat = () =>
    void handleNewThread({ environmentId, projectId }, { branch: null, worktreePath: null });

  const activeCount = chats.filter((entry) => entry.chat.working).length;
  const awaitingCount = chats.filter((entry) => entry.chat.awaitsYou).length;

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
              <Button size="compact" variant="ghost" onClick={openPullRequests}>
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

            {team === null || solo ? null : (
              <TeamNeedsYou
                team={team}
                waitingChats={chats
                  .filter((entry) => entry.chat.awaitsYou)
                  .map((entry) => ({ id: entry.shell.id, title: entry.chat.title }))}
                openChat={openChat}
                openPullRequests={openPullRequests}
              />
            )}
            {team === null || currentIsScratch ? null : (
              <TeamTaskBoard
                environmentId={environmentId}
                projectId={projectId}
                team={team}
                chats={
                  new Map(
                    chats.map(({ shell, chat }) => [
                      shell.id,
                      { id: shell.id, working: chat.working, awaitsYou: chat.awaitsYou },
                    ]),
                  )
                }
                openChat={openChat}
                openPullRequests={openPullRequests}
              />
            )}
            {solo ? (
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
                  label="Project chats"
                  value={chats.length}
                  detail={chats.length === 1 ? "1 active thread" : `${chats.length} total threads`}
                  icon={
                    <MessageSquareIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  }
                />
                <MetricCard
                  label="Sync & mode"
                  value="Local"
                  detail="Private to this computer"
                  icon={<UsersIcon className="size-3.5 text-muted-foreground" aria-hidden />}
                />
              </div>
            ) : null}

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
              <Section title="Who is doing what" aside={`${team.members.length} members`}>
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
