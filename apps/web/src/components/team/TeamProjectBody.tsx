// team-layer: a team project's page under its name: what needs this person, the tasks, the
// coordinator, and beside them the team, the decisions and the instructions. Notes and handoffs
// have a tab of their own. A part with nothing in it is not drawn.
import { projectMergeFixes, projectMergePairs } from "@t3tools/client-runtime/state/teamMerging";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";

import { TeamTaskBoard } from "./board/TeamTaskBoard";
import { CoordinatorCard } from "./projects/CoordinatorCard";
import type { ProjectChat } from "./projects/coordinatorState";
import { ProjectColumns } from "./projects/ProjectBrief";
import { SharedWithYou } from "./projects/SharedWithYou";
import type { ProjectOverviewState } from "./projects/useProjectOverview";
import { TeamHandoffs } from "./TeamHandoffs";
import { NotesSection, Section } from "./TeamHomeParts";
import { type TeamHomeTab, TeamHomeTabs } from "./TeamHomeTabs";
import { TeamMergingList } from "./TeamMerging";
import { TeamNeedsYou } from "./TeamNeedsYou";
import { TeamPeople } from "./TeamPeople";

/** Nothing to say about merging means no section, not a sentence about nothing. */
export function MergingSection(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly team: TeamFeedTeam;
  readonly pathPrefix: string;
}) {
  const { team, projectId } = props;
  if (
    projectMergePairs(team, projectId).length === 0 &&
    projectMergeFixes(team, projectId).length === 0
  ) {
    return null;
  }
  return (
    <Section title="Does it fit together?">
      <TeamMergingList {...props} />
    </Section>
  );
}

export function TeamProjectBody(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly team: TeamFeedTeam;
  readonly pathPrefix: string;
  readonly projectFolder: string | null;
  readonly overview: ProjectOverviewState | null;
  readonly chats: ReadonlyMap<string, ProjectChat>;
  readonly catchUp: ReactNode;
  readonly openChat: (threadId: string) => void;
  readonly openPullRequests: () => void;
}) {
  const { environmentId, projectId, team, pathPrefix, chats, openChat, openPullRequests } = props;
  const [tab, setTab] = useState<TeamHomeTab>("work");

  const openNote = (noteId: string) => {
    // The note is only on the page once its tab is drawn.
    flushSync(() => setTab("notes"));
    const note = document.querySelector<HTMLElement>(`[data-team-note="${CSS.escape(noteId)}"]`);
    note?.scrollIntoView({ block: "center" });
    // The button that was pressed left with its tab; the keyboard goes on from the note.
    note?.focus({ preventScroll: true });
  };

  const work = (
    <>
      <TeamNeedsYou
        team={team}
        waitingChats={[...chats.values()].filter((chat) => chat.awaitsYou)}
        openChat={openChat}
        openNote={openNote}
        openPullRequests={openPullRequests}
      />
      {props.catchUp}
      <ProjectColumns
        state={props.overview}
        people={
          <Section title="Team">
            <TeamPeople team={team} pathPrefix={pathPrefix} />
          </Section>
        }
      >
        <TeamTaskBoard
          environmentId={environmentId}
          projectId={projectId}
          team={team}
          chats={chats}
          openChat={openChat}
          openPullRequests={openPullRequests}
        />
        <SharedWithYou environmentId={environmentId} projectId={projectId} team={team} />
        <CoordinatorCard
          environmentId={environmentId}
          projectId={projectId}
          overview={props.overview}
          chats={chats}
        />
        <MergingSection
          environmentId={environmentId}
          projectId={projectId}
          team={team}
          pathPrefix={pathPrefix}
        />
      </ProjectColumns>
    </>
  );

  return (
    <TeamHomeTabs
      tab={tab}
      onTab={setTab}
      work={work}
      notes={
        <>
          <NotesSection
            environmentId={environmentId}
            team={team}
            pathPrefix={pathPrefix}
            projectFolder={props.projectFolder}
          />
          <TeamHandoffs team={team} />
        </>
      }
    />
  );
}
