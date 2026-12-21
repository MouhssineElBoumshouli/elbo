// team-layer: who is doing what, beside the tasks on the project page.
import { TASK_STATUS_WORDS } from "@t3tools/client-runtime/state/teamBoard";
import { claimPathsInProject } from "@t3tools/client-runtime/state/teamHome";
import {
  holderHue,
  holderInitials,
  teamMemberName,
} from "@t3tools/client-runtime/state/teamMarkers";
import type { TeamFeedTeam, TeamMember } from "@t3tools/contracts";

import { formatRelativeTimeLabel } from "~/timestampFormat";

import { pathList } from "./TeamHomeParts";
import { TeamFace } from "./TeamHolderMarks";

export function TeamPeople(props: { readonly team: TeamFeedTeam; readonly pathPrefix: string }) {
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
    <ul className="flex flex-col gap-3">
      {people.map((member) => (
        <PersonRow
          key={member.memberId}
          team={team}
          member={member}
          pathPrefix={props.pathPrefix}
        />
      ))}
    </ul>
  );
}

function PersonRow(props: {
  readonly team: TeamFeedTeam;
  readonly member: TeamMember;
  readonly pathPrefix: string;
}) {
  const { team, member } = props;
  const isMe = member.memberId === team.me;
  const claims = team.claims.filter((claim) => claim.memberId === member.memberId);
  const paths = pathList([
    ...new Set(claims.flatMap((claim) => claimPathsInProject(claim, props.pathPrefix))),
  ]);
  const tasks = team.tasks
    .filter((task) => task.ownerMemberId === member.memberId && task.status !== "todo")
    .map((task) => `${task.title} (${TASK_STATUS_WORDS[task.status].toLowerCase()})`);
  const notes = claims.flatMap((claim) => (claim.note === null ? [] : [claim.note]));
  const doing = [
    tasks.length > 0 ? tasks.join(", ") : notes[0],
    paths === null ? undefined : `editing ${paths}`,
    claims.some((claim) => claim.branch !== undefined) ? "not merged yet" : undefined,
  ].filter((part) => part !== undefined);
  return (
    <li className="flex items-start gap-2.5 text-xs">
      <TeamFace
        initials={holderInitials(member.displayName)}
        hue={holderHue(`member:${member.memberId}`)}
        size="md"
      />
      <div className="min-w-0 grow">
        <div className="truncate text-sm font-medium">
          {isMe ? "You" : teamMemberName(team, member.memberId)}
        </div>
        <div className="line-clamp-2 break-words text-muted-foreground">
          {doing.length === 0 ? "Nothing right now" : doing.join(" · ")}
        </div>
        {isMe ? null : (
          <div className="text-muted-foreground">
            seen {formatRelativeTimeLabel(member.lastSeenAt)}
          </div>
        )}
      </div>
    </li>
  );
}
