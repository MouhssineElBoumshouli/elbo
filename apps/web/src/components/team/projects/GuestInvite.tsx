// team-layer: Elbo's "Invite to this chat" (team/PROJECTS_PLAN.md slice 5): why an invite could
// not be made, and in a team project the link sent to a teammate as a team note.
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { TeamMember, TeamMemberId } from "@t3tools/contracts/team";
import { CheckIcon, SendIcon } from "lucide-react";
import { useState } from "react";

import { useQuietThreadProjection } from "~/state/entities";
import { useTeamFeed } from "~/state/teamFeed";

import { useNoteAction } from "../TeamNoteItem";
import { Button } from "../../ui/button";
import {
  INVITE_NOTE_WARNING,
  type InviteFailure,
  inviteNoteText,
  inviteRecipients,
} from "./guestInvite.logic";

export function GuestShareFailure({ failure }: { readonly failure: InviteFailure }) {
  return (
    <p role="alert" className="text-destructive text-xs">
      {failure.message}
      {failure.helpUrl === null ? null : (
        <>
          {" "}
          <a
            href={failure.helpUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {failure.helpUrl.replace(/^https:\/\//, "")}
          </a>
        </>
      )}
    </p>
  );
}

/** Nothing outside a team project: there only Copy link. */
export function SendInviteToTeammates({
  threadRef,
  url,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly url: string;
}) {
  const thread = useQuietThreadProjection(threadRef)?.projection.thread ?? null;
  const teams = useTeamFeed(threadRef.environmentId);
  const act = useNoteAction(threadRef.environmentId);
  const target = thread === null ? null : inviteRecipients(teams, thread.projectId);
  if (thread === null || target === null) return null;
  return (
    <InviteTeammateButtons
      recipients={target.members}
      onSend={(memberId) =>
        act(
          {
            _tag: "write",
            teamId: target.teamId,
            text: inviteNoteText(thread.title, url),
            to: memberId,
            forAgents: false,
          },
          "The link was not sent",
        )
      }
    />
  );
}

export function InviteTeammateButtons({
  recipients,
  onSend,
}: {
  readonly recipients: ReadonlyArray<TeamMember>;
  /** Resolves true once the note is saved. */
  readonly onSend: (memberId: TeamMemberId) => Promise<boolean>;
}) {
  const [sent, setSent] = useState<ReadonlySet<TeamMemberId>>(new Set());
  const [sending, setSending] = useState<TeamMemberId | null>(null);
  const send = async (memberId: TeamMemberId) => {
    setSending(memberId);
    const saved = await onSend(memberId);
    setSending(null);
    if (saved) setSent((ids) => new Set(ids).add(memberId));
  };
  return (
    <div className="mt-3 flex flex-col gap-2" data-guest-invite-teammates>
      <div className="flex flex-wrap gap-2">
        {recipients.map((member) => {
          const done = sent.has(member.memberId);
          return (
            <Button
              key={member.memberId}
              size="sm"
              variant="outline"
              disabled={sending !== null || done}
              onClick={() => void send(member.memberId)}
            >
              {done ? <CheckIcon /> : <SendIcon />}
              {done ? `Sent to ${member.displayName}` : `Send the link to ${member.displayName}`}
            </Button>
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">{INVITE_NOTE_WARNING}</p>
    </div>
  );
}
