// team-layer: the newest handoff notes on Team home.
import { teamMemberName } from "@t3tools/client-runtime/state/teamMarkers";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

import { teamRelativeTime } from "~/components/team/teamRelativeTime";

import { Muted, Section } from "./TeamHomeParts";

export function TeamHandoffs(props: { readonly team: TeamFeedTeam }) {
  const { team } = props;
  return (
    <Section title="What people finished last">
      {team.handoffs.length === 0 ? (
        <Muted>No handoffs yet. Finished chats leave a concise handoff here for teammates.</Muted>
      ) : (
        <ul className="divide-y divide-border border-t border-border text-sm">
          {team.handoffs.map((handoff) => (
            <li key={handoff.handoffId} className="py-2.5">
              <span className="font-medium text-foreground">
                {teamMemberName(team, handoff.memberId)}
              </span>
              <span className="text-muted-foreground">
                {" "}
                · {teamRelativeTime(handoff.createdAt)}:{" "}
              </span>
              <span className="text-foreground/90">{handoff.headline}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
