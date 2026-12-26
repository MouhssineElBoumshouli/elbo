// team-layer: "Invite a teammate" on Team home: their GitHub username, and Elbo sends the invite.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useState } from "react";

import { teamOnboarding } from "~/state/teamOnboarding";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { useOnboardingCall } from "./useOnboardingCall";

export function InviteTeammate(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const invite = useAtomCommand(teamOnboarding.invite, { reportFailure: false });
  const { busy, call } = useOnboardingCall();
  const [login, setLogin] = useState("");
  const [answer, setAnswer] = useState<{ readonly ok: boolean; readonly text: string } | null>(
    null,
  );

  const send = async () => {
    const result = await call(
      () =>
        invite({
          environmentId: props.environmentId,
          input: { projectId: props.projectId, login: login.trim() },
        }),
      "Could not send the invite",
    );
    if (result === null) return;
    setAnswer(result);
    if (result.ok) setLogin("");
  };

  return (
    <div className="flex flex-col gap-2" data-invite-teammate>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <Input
          className="min-w-0 flex-1"
          aria-label="Their GitHub username"
          placeholder="Their GitHub username"
          value={login}
          onChange={(event) => setLogin(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={busy || login.trim() === ""}>
          {busy ? "Sending…" : "Invite"}
        </Button>
      </form>
      {answer ? (
        <p
          className={
            answer.ok ? "text-xs text-muted-foreground" : "text-xs text-warning-foreground"
          }
        >
          {answer.text}
        </p>
      ) : null}
    </div>
  );
}
