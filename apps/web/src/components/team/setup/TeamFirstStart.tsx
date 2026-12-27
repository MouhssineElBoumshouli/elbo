// team-layer: the first start (team/WINDOWS_RELEASE_PLAN.md section 4b). Three steps only: pick a
// project, connect one AI (upstream's Welcome agents, which install and sign in on the
// server), start a chat. Upstream's whole welcome page stays one click away as "More options".
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { TEAM_CLAUDE_FREE_PLAN_MESSAGE, teamPlanLacksCoding } from "@t3tools/shared/teamAgentPlans";
import { buildTeamSetupRows, hasReadyAgent } from "@t3tools/shared/teamSetupRows";
import { useAtomValue } from "@effect/atom-react";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity";
import { CheckIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { openCommandPalette } from "../../../commandPaletteBus";
import { completeOnboarding } from "../../../onboarding/firstRun";
import { ensureLocalApi } from "../../../localApi";
import { useEnvironmentSettings } from "../../../hooks/useSettings";
import { Button } from "../../ui/button";
import { ScrollArea } from "../../ui/scroll-area";
import { SidebarInset } from "../../ui/sidebar";
import { AgentsSection } from "../../onboarding/WelcomePage";
import { serverEnvironment } from "../../../state/server";
import { useAddProjectFolder } from "../onboarding/useAddProjectFolder";
import { ProblemReportsQuestion } from "../ProblemReports";
import { useCreateProject } from "../projects/useCreateProject";
import { FirstProjectStep } from "./FirstProjectStep";
import { useProjects } from "../../../state/entities";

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
  const providers = useAtomValue(serverEnvironment.providersValueAtom(environmentId));
  const createProject = useCreateProject(environmentId);
  const [chosen, setPicked] = useState<{ ref: ScopedProjectRef; title: string } | null>(null);
  // A project made in another window or on an earlier visit counts too.
  const latest = useProjects()
    .filter((entry) => entry.environmentId === environmentId && !entry.isScratch)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const project =
    chosen ??
    (latest === undefined
      ? null
      : { ref: scopeProjectRef(environmentId, latest.id), title: latest.title });
  const [moreAis, setMoreAis] = useState(false);
  const [picking, setPicking] = useState(false);
  const [starting, setStarting] = useState(false);
  // An AI the person chose to set up from the Free-plan notice; the agent list opens it.
  const [setupTarget, setSetupTarget] = useState<ProviderInstanceId | undefined>(undefined);
  const freeClaude = (providers ?? []).some(teamPlanLacksCoding);
  const defaultModel = useEnvironmentSettings(environmentId, (s) => s.defaultModelSelection);
  const rows = buildTeamSetupRows(providers ?? [], null);
  // OpenCode's own default can be a paid model, so it counts once a model is picked for it.
  const openCodeWaiting = rows.some(
    (row) =>
      row.driver === "opencode" &&
      row.state === "ready" &&
      row.instanceId !== defaultModel?.instanceId,
  );
  const usable = rows.filter(
    (row) => row.driver !== "opencode" || row.instanceId === defaultModel?.instanceId,
  );
  const aiReady = hasReadyAgent(usable);
  // A row's name can end in its account's e-mail; the AI's own name is enough here.
  const readyNames = [
    ...new Set(
      usable
        .filter((row) => row.group === "agent" && row.state === "ready")
        .map((row) => row.name.replace(/ \(.*\)$/, "")),
    ),
  ];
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
    if (picked !== null) setPicked(picked);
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

          <Step number={1} title="Start a project" done={project !== null}>
            <FirstProjectStep
              title={project?.title ?? null}
              opening={picking}
              onCreate={async (name) => {
                const made = await createProject(name);
                if (made !== null) setPicked(made);
                return made !== null;
              }}
              onOpenFolder={() => void pickFolder()}
            />
          </Step>

          <Step number={2} title="Connect one AI" done={aiReady}>
            <div className="mb-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <p>
                {aiReady
                  ? `${readyNames.join(" and ")} ${readyNames.length === 1 ? "is" : "are"} ready. That's enough to start.`
                  : openCodeWaiting
                    ? "Pick a model under Free or other models, then Use this model."
                    : "One working AI is enough."}
              </p>
              {aiReady ? (
                <Button size="xs" variant="outline" onClick={() => setMoreAis(!moreAis)}>
                  {moreAis ? "Hide the others" : "Add another"}
                </Button>
              ) : null}
            </div>
            {freeClaude ? (
              <div
                className="mb-3 flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/8 p-3 text-sm"
                data-team-free-plan
              >
                <p>{TEAM_CLAUDE_FREE_PLAN_MESSAGE}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setSetupTarget(ProviderInstanceId.make("codex"))}
                  >
                    Try Codex free
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setSetupTarget(ProviderInstanceId.make("opencode"))}
                  >
                    Use free models
                  </Button>
                </div>
              </div>
            ) : null}
            {/* Upstream's section is a page block; inside a step it drops its margins, lines and label. */}
            <div
              hidden={aiReady && !moreAis}
              className="[&>div]:mt-0 [&>div]:border-t-0 [&_section]:border-b-0 [&_section]:py-0 sm:[&_section]:grid-cols-1 [&_section>div:first-child]:hidden"
            >
              <AgentsSection
                key={setupTarget ?? "none"}
                environmentId={environmentId}
                label="this computer"
                isPrimary={false}
                setupInstanceId={setupTarget}
                onImportSourceEnabled={() => undefined}
                headline={false}
              />
            </div>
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
                {project === null ? "Start a project first." : "Connect one AI first."}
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
