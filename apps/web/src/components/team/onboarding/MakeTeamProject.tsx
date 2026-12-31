// team-layer: "Make this a team project" on Team home (team/FINISH_LINE.md row 8). One clear modal
// dialog checks Git & GitHub, lists every step, surfaces errors inline, and confirms before running.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamMakePreview } from "@t3tools/contracts/teamOnboarding";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  RefreshCwIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";

import { teamOnboarding } from "~/state/teamOnboarding";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogAction,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { toastManager } from "../../ui/toast";
import { failureText, toastIfFailed } from "../failureToast";
import { TEAM_SETUP_PATH } from "../rail/teamRail";

export function MakeTeamProject(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly projectTitle?: string | undefined;
  readonly variant?: "default" | "outline" | undefined;
  readonly size?: "sm" | "compact" | undefined;
}) {
  const { environmentId, projectId, projectTitle, variant = "outline", size = "compact" } = props;
  const navigate = useNavigate();
  const previewMake = useAtomCommand(teamOnboarding.previewMake, { reportFailure: false });
  const make = useAtomCommand(teamOnboarding.make, { reportFailure: false });
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"idle" | "checking" | "creating">("idle");
  const [preview, setPreview] = useState<TeamMakePreview | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const checkProject = async () => {
    setPhase("checking");
    setErrorText(null);
    setPreview(null);
    const result = await previewMake({ environmentId, input: { projectId } });
    if (result._tag === "Failure") setErrorText(failureText(result));
    else setPreview(result.value);
    setPhase("idle");
  };

  const handleOpen = () => {
    setOpen(true);
    void checkProject();
  };

  const confirm = async () => {
    setPhase("creating");
    setErrorText(null);
    const result = await make({ environmentId, input: { projectId } });
    if (result._tag === "Failure") {
      setErrorText(failureText(result));
      toastIfFailed("Could not make the team", result);
    } else {
      setOpen(false);
      toastManager.add({
        type: "success",
        title: `Team "${result.value.teamName}" is ready`,
        description: "Invite your teammates from the Team page.",
      });
    }
    setPhase("idle");
  };

  const busy = phase !== "idle";
  const needsGitHubSetup = preview?._tag === "blocked" && preview.needsSignIn === true;

  return (
    <>
      <Button variant={variant} size={size} onClick={handleOpen} data-make-team-trigger="">
        <UsersIcon />
        Make this a team project
      </Button>
      {open ? (
        <Dialog
          open
          onOpenChange={(next) => {
            if (!next && phase !== "creating") setOpen(false);
          }}
        >
          <DialogPopup className="max-w-lg" showCloseButton={phase !== "creating"}>
            <DialogHeader>
              <DialogTitle>Make this a team project</DialogTitle>
              <DialogDescription>
                Everyone you invite sees the tasks, the notes and who is on what
                {projectTitle ? ` in "${projectTitle}"` : ""}. It uses a private GitHub project.
              </DialogDescription>
            </DialogHeader>
            <DialogPanel>
              {phase === "checking" ? (
                <div
                  className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/40 px-3.5 py-3 text-sm text-muted-foreground"
                  data-make-team-loading=""
                >
                  <Loader2Icon className="size-4 shrink-0 animate-spin" aria-hidden />
                  Checking the project and your GitHub sign-in…
                </div>
              ) : errorText !== null ? (
                <div
                  className="flex flex-col gap-2.5 rounded-lg border border-destructive/35 bg-destructive/8 p-3.5 text-sm text-foreground"
                  data-make-team-error=""
                >
                  <div className="flex items-start gap-2">
                    <AlertCircleIcon
                      className="mt-0.5 size-4 shrink-0 text-destructive"
                      aria-hidden
                    />
                    <span>{errorText}</span>
                  </div>
                  <div>
                    <Button size="sm" variant="outline" onClick={() => void checkProject()}>
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </div>
                </div>
              ) : preview?._tag === "blocked" ? (
                <div
                  className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3.5 text-sm text-warning-foreground"
                  data-make-team-blocked=""
                >
                  <div className="flex items-start gap-2">
                    <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{preview.reason}</span>
                  </div>
                  {needsGitHubSetup ? (
                    <div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setOpen(false);
                          void navigate({ to: TEAM_SETUP_PATH });
                        }}
                      >
                        Open Setup
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : preview?._tag === "ready" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    What Elbo will do
                  </p>
                  <ol
                    className="flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/30 p-3.5 text-sm text-foreground"
                    data-make-team-steps=""
                  >
                    {preview.steps.map((step, index) => (
                      <li key={step} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary tabular-nums">
                          {index + 1}
                        </span>
                        <span className="leading-snug">{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2Icon className="size-3.5 shrink-0 text-success" aria-hidden />
                    Teammates join from Elbo with Join a team once you invite them.
                  </p>
                </div>
              ) : null}
            </DialogPanel>
            <DialogFooter>
              <Button
                size="sm"
                variant="ghost"
                disabled={phase === "creating"}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              {preview?._tag === "ready" ? (
                <DialogAction size="sm" disabled={busy} onClick={() => void confirm()}>
                  {phase === "creating" ? (
                    <>
                      <Loader2Icon className="size-3.5 animate-spin" aria-hidden />
                      Setting up team…
                    </>
                  ) : (
                    "Make it a team project"
                  )}
                </DialogAction>
              ) : null}
            </DialogFooter>
          </DialogPopup>
        </Dialog>
      ) : null}
    </>
  );
}
