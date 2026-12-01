// team-layer: "Make this a team project" on Team home (team/FINISH_LINE.md row 8). One confirm lists
// every step, from creating a private GitHub repo to starting the team's shared state.
import type { EnvironmentId, ProjectId, TeamMakePreview } from "@t3tools/contracts";
import { UsersIcon } from "lucide-react";
import { useState } from "react";

import { teamOnboarding } from "~/state/teamOnboarding";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../../ui/button";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../../ui/popover";
import { toastManager } from "../../ui/toast";
import { useOnboardingCall } from "./useOnboardingCall";

export function MakeTeamProject(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const { environmentId, projectId } = props;
  const previewMake = useAtomCommand(teamOnboarding.previewMake, { reportFailure: false });
  const make = useAtomCommand(teamOnboarding.make, { reportFailure: false });
  const { busy, call } = useOnboardingCall();
  const [preview, setPreview] = useState<TeamMakePreview | null>(null);
  const [open, setOpen] = useState(false);

  const load = async (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setPreview(null);
    setPreview(
      await call(
        () => previewMake({ environmentId, input: { projectId } }),
        "Could not check the project",
      ),
    );
  };

  const confirm = async () => {
    const made = await call(
      () => make({ environmentId, input: { projectId } }),
      "Could not make the team",
    );
    if (made === null) return;
    setOpen(false);
    toastManager.add({
      type: "success",
      title: `Team "${made.teamName}" is ready`,
      description: "Invite your teammates from Team home.",
    });
  };

  return (
    <Popover open={open} onOpenChange={(next) => void load(next)}>
      <div>
        <PopoverTrigger
          render={
            <Button variant="outline" size="compact">
              <UsersIcon />
              Make this a team project
            </Button>
          }
        />
      </div>
      <PopoverPopup side="top" align="start" width="md" padding="compact">
        <PopoverTitle>What will happen</PopoverTitle>
        {preview === null ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {busy ? "Checking the project…" : ""}
          </p>
        ) : preview._tag === "blocked" ? (
          <p className="mt-2 text-xs text-warning-foreground" data-make-team-blocked>
            {preview.reason}
          </p>
        ) : (
          <>
            <ol
              className="mt-2 flex list-decimal flex-col gap-1 pl-4 text-xs text-muted-foreground"
              data-make-team-steps
            >
              {preview.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-muted-foreground">
              Teammates join from Elbo with Join a team, once you invite them.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => void confirm()}>
                {busy ? "Working…" : "Make it a team project"}
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </PopoverPopup>
    </Popover>
  );
}
