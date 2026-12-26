// team-layer: the project page's "Shared with you" (PROJECTS_PLAN.md slice 3): copies of chats
// teammates sent to this person, each opened as a new chat whose AI already knows it.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamChatCopySummary } from "@t3tools/contracts/teamChatCopy";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

import { useState } from "react";

import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useEnvironmentQuery } from "~/state/query";
import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";
import { teamRelativeTime } from "~/components/team/teamRelativeTime";

import { Button } from "../../ui/button";
import { toastIfFailed } from "../failureToast";
import { Section } from "../TeamHomeParts";

const firstMessageFor = (fromName: string) =>
  `${fromName} shared this chat with me. Tell me briefly where it stands and what is left to do.`;

function SharedCopyRow(props: {
  readonly copy: TeamChatCopySummary;
  readonly opening: boolean;
  readonly onOpen: () => void;
}) {
  const { copy } = props;
  return (
    <li className="flex min-w-0 items-center gap-3">
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate text-sm text-foreground">{copy.title}</span>
        <span className="truncate text-xs text-muted-foreground">
          from {copy.fromName} · {teamRelativeTime(copy.sentAt)}
          {copy.truncated ? " · earlier messages left out" : ""}
        </span>
      </div>
      <Button size="xs" variant="outline" disabled={props.opening} onClick={props.onOpen}>
        Open as a new chat
      </Button>
    </li>
  );
}

export function SharedWithYou(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly team: TeamFeedTeam | null;
}) {
  const { environmentId, projectId, team } = props;
  const teamProject = team !== null && !team.solo;
  const query = useEnvironmentQuery(
    teamProject ? teamPlanning.chatCopies({ environmentId, input: { projectId } }) : null,
  );
  const newThread = useNewThreadHandler();
  const openChatCopy = useAtomCommand(teamPlanning.openChatCopy, { reportFailure: false });
  const [opening, setOpening] = useState(false);
  const copies = query.data?.copies ?? [];
  if (!teamProject || copies.length === 0) return null;

  const open = async (copy: TeamChatCopySummary) => {
    const opened = await newThread(
      { environmentId, projectId },
      { branch: null, worktreePath: null, prompt: firstMessageFor(copy.fromName) },
    );
    if (opened === null) return;
    // The draft's id becomes the chat's id once its first message is sent.
    const result = await openChatCopy({
      environmentId,
      input: { projectId, copyId: copy.copyId, threadId: opened.threadId },
    });
    toastIfFailed("The shared chat was not opened", result);
  };

  return (
    <Section title="Shared with you">
      <ul className="flex flex-col gap-3">
        {copies.map((copy) => (
          <SharedCopyRow
            key={copy.copyId}
            copy={copy}
            opening={opening}
            onOpen={() => {
              setOpening(true);
              void open(copy).finally(() => setOpening(false));
            }}
          />
        ))}
      </ul>
    </Section>
  );
}
