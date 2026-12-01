// team-layer: the first start (team/WINDOWS_RELEASE_PLAN.md section 4b). Three steps only: pick a
// project folder, connect one AI (the same rows as Check my setup), start a chat. Upstream's
// welcome page stays one click away as "More options".
import type { EnvironmentId, ScopedProjectRef } from "@t3tools/contracts";
import { hasReadyAgent } from "@t3tools/shared/teamSetupRows";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity";
import { Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { openCommandPalette } from "../../../commandPaletteBus";
import { completeOnboarding } from "../../../onboarding/firstRun";
import { ensureLocalApi } from "../../../localApi";
import { Button } from "../../ui/button";
import { ScrollArea } from "../../ui/scroll-area";
import { SidebarInset } from "../../ui/sidebar";
import { TeamSetupRows, useTeamSetupRows } from "./TeamSetupPanel";
import { useAddProjectFolder } from "../onboarding/useAddProjectFolder";
import { ProblemReportsQuestion } from "../ProblemReports";

function Step({
  number,
  title,
  done,
  children,
}: {
  readonly number: number;
  readonly title: string;
  readonly done: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex gap-4 border-b border-border/60 py-6 last:border-b-0">
      <span
        className={
          done
            ? "flex size-7 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"
            : "flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground"
        }
      >
        {done ? <CheckIcon className="size-4" /> : number}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-medium">{title}</h2>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  );
}

export function TeamFirstStart({
  environmentId,
  onDone,
  onMore,
}: {
  readonly environmentId: EnvironmentId;
  readonly onDone: (projectRef: ScopedProjectRef | undefined) => Promise<void>;
  readonly onMore: () => void;
}) {
  const addProjectFolder = useAddProjectFolder(environmentId);
  const setup = useTeamSetupRows(environmentId);
  const [project, setProject] = useState<{ ref: ScopedProjectRef; title: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const [starting, setStarting] = useState(false);
  const aiReady = hasReadyAgent(setup.rows);
  const canPickNatively = typeof window !== "undefined" && window.desktopBridge !== undefined;

  const addPickedFolder = async () => {
    const path = await ensureLocalApi().dialogs.pickFolder();
    return path ? addProjectFolder(path) : null;
  };

  const pickFolder = async () => {
    if (!canPickNatively) {
      openCommandPalette({ open: "add-project" });
      return;
    }
    setPicking(true);
    const picked = await addPickedFolder().catch(() => null);
    setPicking(false);
    if (picked !== null) setProject(picked);
  };

  const finish = async (projectRef: ScopedProjectRef | undefined) => {
    await completeOnboarding();
    await onDone(projectRef);
  };

  const start = async () => {
    setStarting(true);
    await finish(project?.ref).catch(() => undefined);
    setStarting(false);
  };

  return (
    <SidebarInset>
      <ScrollArea className="h-full">
        <div className="mx-auto w-full max-w-2xl px-4 py-10">
          <h1 className="text-2xl font-semibold">Welcome to {TEAM_IDENTITY.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Three steps, then you can work.</p>

          <Step number={1} title="Pick a project folder" done={project !== null}>
            {project === null ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button disabled={picking} onClick={() => void pickFolder()}>
                  {picking ? "Opening…" : "Pick a folder"}
                </Button>
                <Button variant="outline" render={<Link to="/join" />}>
                  Join a team
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-sm">
                <span>{project.title}</span>
                <Button size="xs" variant="outline" onClick={() => void pickFolder()}>
                  Pick another
                </Button>
              </div>
            )}
          </Step>

          <Step number={2} title="Connect one AI" done={aiReady}>
            <p className="mb-2 text-sm text-muted-foreground">
              {aiReady ? "One is ready. That's enough to start." : "One working AI is enough."}
            </p>
            <TeamSetupRows environmentId={environmentId} setup={setup} agentsOnly />
          </Step>

          <Step number={3} title="Start a chat" done={false}>
            <Button
              disabled={project === null || !aiReady || starting}
              onClick={() => void start()}
            >
              {starting ? "Starting…" : "Start a chat"}
            </Button>
            {project === null || !aiReady ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {project === null ? "Pick a folder first." : "Connect one AI first."}
              </p>
            ) : null}
          </Step>

          <div className="mt-6">
            <ProblemReportsQuestion environmentId={environmentId} />
          </div>

          <div className="mt-6 flex items-center justify-between">
            <Button size="sm" variant="ghost-muted" onClick={onMore}>
              More options
            </Button>
            <Button size="sm" variant="ghost-muted" onClick={() => void finish(undefined)}>
              Skip for now
            </Button>
          </div>
        </div>
      </ScrollArea>
    </SidebarInset>
  );
}
