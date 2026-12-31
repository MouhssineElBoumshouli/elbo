/**
 * team-layer: the Team home / Today workspace overview (team/UI_PLAN.md slice 4); for a team
 * it is the project page (PROJECTS_PLAN.md slices 1-3): goal, coordinator, shared chats, parts
 * and the brief.
 * This file holds the header and the solo page; TeamProjectBody is the team's page.
 */
import { nextToStart } from "@t3tools/client-runtime/state/teamBoard";
import { isScratchProject } from "@t3tools/client-runtime/state/projects";
import { buildCatchUp, type TeamHomeChat } from "@t3tools/client-runtime/state/teamHome";
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";
import {
  BookMarkedIcon,
  HouseIcon,
  MessageSquarePlusIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useClientSettings } from "~/hooks/useSettings";
import { useProject, useProjects, useQuietThreadShells } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { teamAwaitsUser, useTeamFeed, useTeamThreadCardsByThread } from "~/state/teamFeed";
import { formatDayAwareTimestamp } from "~/timestampFormat";

import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../ui/popover";
import { ScrollArea } from "../ui/scroll-area";
import { SidebarInset } from "../ui/sidebar";
import { WorkspacePageContainer } from "../WorkspacePageContainer";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { SkillsManagerDialog } from "../skills/SkillsManagerDialog";
import { TeamTaskBoard } from "./board/TeamTaskBoard";
import { CatchUp, NotesSection, Section } from "./TeamHomeParts";
import { MakeTeamSection, SoloChats } from "./TeamHomeSolo";
import { MergingSection, TeamProjectBody } from "./TeamProjectBody";
import { TeamVersionDone } from "./TeamVersionDone";
import { InviteTeammate } from "./onboarding/InviteTeammate";
import { TeamProjectPicker } from "./TeamProjectPicker";
import { projectChatsById } from "./projects/coordinatorState";
import { ProjectGoal } from "./projects/ProjectBrief";
import { useProjectOverview } from "./projects/useProjectOverview";
import { TeamLatestBanner } from "./onboarding/TeamLatestBanner";
import { syncLabel } from "./TeamPresenceChip";
import { teamPullRequestSearch } from "./teamPullRequests";
import { useLastVisit } from "./useLastVisit";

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
  const overview = useProjectOverview(environmentId, projectId, team);

  const shells = useQuietThreadShells().filter(
    (shell) => shell.environmentId === environmentId && shell.projectId === projectId,
  );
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
        failed: shell.latestRun?.status === "failed",
        // A stopped or failed run ended too, but did not finish.
        completedAt:
          shell.latestRun?.status === "completed" ? (shell.latestRun.completedAt ?? null) : null,
      } satisfies TeamHomeChat,
    }));
  const chatsById = projectChatsById(chats);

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

  const title = solo ? "Today" : "Team";
  const catchUpList = (
    <CatchUp
      title={
        catchUp.firstVisit
          ? "In the last day"
          : `Since ${formatDayAwareTimestamp(catchUp.since, timestampFormat, Date.parse(visit.now))}`
      }
      sentences={catchUp.sentences}
    />
  );
  const sync = team === null ? null : syncLabel(team.sync);

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none isolate">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground">
        <WorkspacePageHeader electron={isElectron}>
          <div className="flex w-full items-center gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              {solo ? <HouseIcon className="size-4" /> : <UsersIcon className="size-4" />}
              {title}
            </span>
            <span className="grow" />
            {solo ? null : (
              <Button size="compact" variant="ghost" onClick={openPullRequests}>
                <PullRequestGlyph.pullRequest className="size-3.5 max-sm:hidden" />
                Pull requests
              </Button>
            )}
            <Button size="compact" variant="ghost" onClick={() => setSkillsOpen(true)}>
              <BookMarkedIcon className="size-3.5 max-sm:hidden" />
              Skills
            </Button>
            {/* A solo project has it lower down, beside what working together means. */}
            {solo ? null : (
              <Button size="compact" variant="ghost" onClick={() => void navigate({ to: "/join" })}>
                <UserPlusIcon className="size-3.5 max-sm:hidden" />
                Join a team
              </Button>
            )}
          </div>
        </WorkspacePageHeader>
        <SkillsManagerDialog
          open={skillsOpen}
          onOpenChange={setSkillsOpen}
          environmentId={environmentId}
          projectId={currentIsScratch ? null : projectId}
        />

        <ScrollArea observeContent className="min-h-0 flex-1">
          <WorkspacePageContainer width="wide" data-team-home={solo ? "solo" : "team"}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-semibold tracking-tight">
                    {solo ? (project?.title ?? "Today") : (team?.name ?? project?.title)}
                  </h1>
                  {solo ? (
                    <Badge variant="outline">Only you</Badge>
                  ) : sync && (sync.warn || team?.sync.unshared) ? (
                    <Badge variant={sync.warn ? "warning" : "outline"}>{sync.text}</Badge>
                  ) : null}
                </div>
                <ProjectGoal overview={overview?.kind === "ready" ? overview.overview : null} />
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {(realProjects.length > 0 ? realProjects : envProjects).length > 1 ? (
                  <TeamProjectPicker
                    projectId={projectId}
                    projects={realProjects}
                    scratchProjects={
                      // Today always opens a real project when there is one.
                      realProjects.length > 0
                        ? []
                        : envProjects.filter((entry) => isScratchProject(entry, scratchRoot))
                    }
                    teams={teams}
                    onSwitch={switchProject}
                  />
                ) : null}
                {solo ? null : (
                  <Popover>
                    <PopoverTrigger render={<Button size="compact" variant="outline" />}>
                      Invite
                    </PopoverTrigger>
                    <PopoverPopup align="end" className="w-80">
                      <PopoverTitle className="mb-3">Invite a teammate</PopoverTitle>
                      <InviteTeammate environmentId={environmentId} projectId={projectId} />
                    </PopoverPopup>
                  </Popover>
                )}
                <Button
                  size="compact"
                  variant={team && nextToStart(team) ? "outline" : "default"}
                  onClick={startNewChat}
                >
                  <MessageSquarePlusIcon className="size-3.5" />
                  New chat
                </Button>
              </div>
            </div>

            {currentIsScratch ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/8 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    You&apos;re viewing &ldquo;No project&rdquo; (chats without a folder)
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Pick a project folder above to see its tasks and notes, or to work on it with
                    others.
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

            {team !== null && !solo ? (
              <TeamProjectBody
                key={projectId}
                environmentId={environmentId}
                projectId={projectId}
                team={team}
                pathPrefix={pathPrefix}
                projectFolder={project?.workspaceRoot ?? null}
                overview={overview}
                chats={chatsById}
                catchUp={catchUpList}
                openChat={openChat}
                openPullRequests={openPullRequests}
              />
            ) : (
              <>
                {catchUpList}
                {team === null || currentIsScratch ? null : (
                  <TeamTaskBoard
                    environmentId={environmentId}
                    projectId={projectId}
                    team={team}
                    chats={chatsById}
                    openChat={openChat}
                    openPullRequests={openPullRequests}
                  />
                )}
                <Section
                  title="Chats"
                  {...(chats.length === 0 ? {} : { aside: String(chats.length) })}
                >
                  <SoloChats
                    chats={chats}
                    team={team}
                    pathPrefix={pathPrefix}
                    openChat={openChat}
                  />
                </Section>
                {team === null ? null : (
                  <MergingSection
                    environmentId={environmentId}
                    projectId={projectId}
                    team={team}
                    pathPrefix={pathPrefix}
                  />
                )}
                <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
                  <NotesSection
                    environmentId={environmentId}
                    team={team}
                    pathPrefix={pathPrefix}
                    projectFolder={project?.workspaceRoot ?? null}
                  />
                  <MakeTeamSection
                    environmentId={environmentId}
                    projectId={projectId}
                    projectTitle={project?.title}
                    isScratch={currentIsScratch}
                    onJoinTeam={() => void navigate({ to: "/join" })}
                  />
                </div>
              </>
            )}
            {project?.workspaceRoot ? (
              <p className="truncate text-xs text-muted-foreground">
                Folder: <span className="font-mono">{project.workspaceRoot}</span>
              </p>
            ) : null}
          </WorkspacePageContainer>
        </ScrollArea>
      </div>
    </SidebarInset>
  );
}
