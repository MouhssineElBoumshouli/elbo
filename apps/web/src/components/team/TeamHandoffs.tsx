// team-layer: the newest handoff notes on Team home.
import { teamMemberName } from "@t3tools/client-runtime/state/teamMarkers";
import type { TeamFeedTeam } from "@t3tools/contracts";

import { formatRelativeTimeLabel } from "~/timestampFormat";

import { Muted, Section } from "./TeamHomeParts";

export function TeamHandoffs(props: { readonly team: TeamFeedTeam }) {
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
                {teamMemberName(team, handoff.memberId)}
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
