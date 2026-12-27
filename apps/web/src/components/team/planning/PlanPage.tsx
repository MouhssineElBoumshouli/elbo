// team-layer: the planning page (team/PLANNING_FEATURE_PLAN.md section 4, slices 4 and 5): what comes
// before the plan (PlanBefore.tsx), writing and review, the plan and its decisions, and saving it.
import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  type TeamPlanDecideInput,
  teamPlanNeedsAnswer,
  type TeamPlanRunState,
} from "@t3tools/contracts/teamPlanning";
import { useNavigate } from "@tanstack/react-router";
import { ListChecksIcon } from "lucide-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { useProject } from "~/state/entities";
import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { teamPlanning } from "~/state/teamPlanning";
import { useTeamFeed } from "~/state/teamFeed";
import { useAtomCommand } from "~/state/use-atom-command";
import { ScrollArea } from "../../ui/scroll-area";
import { SidebarInset } from "../../ui/sidebar";
import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { WorkspacePageContainer } from "../../WorkspacePageContainer";
import { WorkspacePageHeader } from "../../WorkspacePageHeader";
import { answersFromJson, progressText } from "./planAnswers.logic";
import { PlanBefore } from "./PlanBefore";
import { PlanDecisions } from "./PlanDecisions";
import { newestState, saveBlocked } from "./planDecisions.logic";
import { PlanSaveDialog } from "./PlanSaveDialog";
import { PlanError, PlanInterrupted, PlanProgress, PlanResult } from "./PlanSteps";
import { usePlanDraft } from "./usePlanDraft";
import { usePlanSave } from "./usePlanSave";
import { toastIfFailed } from "../failureToast";
import { failureText } from "./planFailure";
import { PlanLater } from "./PlanLater";

export function PlanPage(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  /** From "New project": ask "Plan it first" or "Start building" before the questions. */
  readonly fresh: boolean;
  readonly runId: string | undefined;
}) {
  const navigate = useNavigate();
  const projectRef = scopeProjectRef(props.environmentId, props.projectId);
  const project = useProject(projectRef);
  const handleNewThread = useNewThreadHandler();
  const team = useTeamFeed(props.environmentId).find((entry) =>
    entry.projects.some((item) => item.projectId === props.projectId),
  );
  const members = team === undefined || team.solo ? null : team.members;
  const draft = usePlanDraft(props.projectId, team);
  const [busy, setBusy] = useState(false);
  const saving = usePlanSave(props.environmentId, props.runId, members !== null);

  const stop = useAtomCommand(teamPlanning.stop, { reportFailure: false });
  const retry = useAtomCommand(teamPlanning.retry, { reportFailure: false });
  const decide = useAtomCommand(teamPlanning.decide, { reportFailure: false });
  const [decided, setDecided] = useState<TeamPlanRunState | null>(null);
  const [pending, setPending] = useState<TeamPlanRunState["answering"]>(null);
  const query = useEnvironmentQuery(
    props.runId === undefined
      ? null
      : teamPlanning.run({ environmentId: props.environmentId, input: { runId: props.runId } }),
  );
  const streamed = query.data;
  const run = props.runId === undefined ? null : newestState(streamed, decided);
  const providers = useAtomValue(serverEnvironment.providersValueAtom(props.environmentId));

  const toRun = (runId: string | undefined) =>
    navigate({
      to: "/plan",
      search: {
        environmentId: props.environmentId,
        projectId: props.projectId,
        ...(runId === undefined ? {} : { runId }),
      },
    });

  const stopRun = async () => {
    if (props.runId === undefined) return;
    setBusy(true);
    const result = await stop({
      environmentId: props.environmentId,
      input: { runId: props.runId },
    });
    setBusy(false);
    toastIfFailed("Could not stop the plan", result);
  };

  const tryAgain = async () => {
    if (props.runId === undefined) return;
    setBusy(true);
    const result = await retry({
      environmentId: props.environmentId,
      input: { runId: props.runId },
    });
    setBusy(false);
    if (result._tag === "Failure") {
      toastManager.add({
        type: "error",
        title: "Could not try again",
        description: failureText(result),
      });
      return;
    }
    setDecided(result.value);
    // The run's stream ended when it was interrupted; follow the new turn from here.
    query.refresh();
  };

  const changeAnswers = () => {
    if (run) draft.setAnswers(answersFromJson(run.answers, draft.answers));
    void toRun(undefined);
  };

  const onDecide = async (number: string, ask: TeamPlanDecideInput["ask"]) => {
    if (props.runId === undefined) return false;
    // The run's stream has ended once the plan is done; this shows the turn until it answers.
    if (ask.kind !== "agree") setPending({ number, kind: ask.kind });
    const result = await decide({
      environmentId: props.environmentId,
      input: { runId: props.runId, number, ask },
    });
    setPending(null);
    if (result._tag === "Failure") {
      toastManager.add({
        type: "error",
        title:
          ask.kind === "push-back"
            ? "The push-back got no answer"
            : "Could not change the decision",
        description: failureText(result),
      });
      return false;
    }
    setDecided((current) => newestState(current, result.value));
    return true;
  };

  const running = run?.status === "running";
  const decisions = {
    decisions: run?.view?.decisions ?? [],
    writer: run?.writer.name ?? "",
    answering: run?.answering ?? pending,
    busy,
    onDecide,
  };
  const blocked = run?.view ? saveBlocked(run.view.decisions) : null;
  const provider = providers?.find((entry) => entry.driver === run?.error?.driver);

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none isolate">
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground"
        data-team-map="" // the navy map behind the page (look/navy.css)
      >
        <WorkspacePageHeader electron={isElectron}>
          <span className="flex items-center gap-2 text-sm font-medium">
            <ListChecksIcon className="size-4" />
            Plan
          </span>
        </WorkspacePageHeader>
        <ScrollArea observeContent className="min-h-0 flex-1">
          <WorkspacePageContainer width="wide" data-plan-step={props.runId ? "run" : "before"}>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">
                {props.fresh ? "New project" : "Plan the next part"} · {project?.title}
              </span>
              <h1 className="text-xl font-semibold">
                {run?.view?.title ??
                  (props.runId !== undefined
                    ? run?.status === "running" || (run === null && query.error === null)
                      ? "Writing the plan"
                      : "The plan was not finished"
                    : "What are you making?")}
              </h1>
            </div>

            {props.runId === undefined ? (
              <PlanBefore
                key={props.projectId}
                environmentId={props.environmentId}
                projectId={props.projectId}
                fresh={props.fresh}
                members={members}
                draft={draft}
                onSkip={(written) =>
                  void handleNewThread(projectRef, written === "" ? undefined : { prompt: written })
                }
                onStarted={toRun}
              />
            ) : null}

            {props.runId !== undefined && run === null ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted-foreground">
                  {query.error ?? "Loading the plan…"}
                </p>
                {query.error !== null ? (
                  <Button onClick={() => void toRun(undefined)}>Back to the description</Button>
                ) : null}
              </div>
            ) : null}
            {run && running ? (
              <PlanProgress state={run} stopping={busy} onStop={() => void stopRun()} />
            ) : null}
            {run?.status === "failed" ? (
              <PlanError
                state={run}
                provider={provider}
                busy={busy}
                onRetry={() => void tryAgain()}
              />
            ) : null}
            {run?.status === "stopped" ? (
              <p className="text-sm text-muted-foreground">{progressText(run)}</p>
            ) : null}
            {run?.status === "interrupted" ? (
              <PlanInterrupted
                text="This was interrupted: the app restarted while the plan was being written."
                busy={busy}
                onRetry={() => void tryAgain()}
              />
            ) : null}
            {run?.status === "done" && run.interrupted?.kind === "decision" ? (
              <PlanInterrupted
                text={`This was interrupted: the app restarted while ${run.writer.name} was answering on decision ${run.interrupted.number}.`}
                busy={busy}
                onRetry={() => void tryAgain()}
              />
            ) : null}
            {run?.status === "done" && run.view ? (
              <PlanResult
                state={run}
                questions={<PlanDecisions which="asked" {...decisions} />}
                aiDecisions={<PlanDecisions which="ai" {...decisions} />}
              />
            ) : null}
            {run && !running ? (
              <div className="flex flex-wrap items-center gap-3">
                {run.status === "done" ? (
                  <Button
                    disabled={
                      busy ||
                      saving.busy ||
                      (blocked !== null && members === null) ||
                      (run.answering ?? pending) !== null
                    }
                    onClick={() => void saving.open()}
                  >
                    Save the plan
                  </Button>
                ) : null}
                <Button
                  variant={run.status === "stopped" ? "default" : "outline"}
                  onClick={changeAnswers}
                >
                  {run.status === "done" ? "Change the answers" : "Back to the description"}
                </Button>
                <Button variant="ghost" onClick={() => void handleNewThread(projectRef)}>
                  Start building
                </Button>
                {blocked !== null && members === null ? (
                  <span className="w-full text-sm text-warning-foreground">{blocked}</span>
                ) : null}
              </div>
            ) : null}
            {run?.status === "done" ? (
              <PlanLater environmentId={props.environmentId} projectId={props.projectId} />
            ) : null}
          </WorkspacePageContainer>
        </ScrollArea>
      </div>
      {saving.preview ? (
        <PlanSaveDialog
          preview={saving.preview}
          saving={saving.busy}
          tellAgents={saving.tellAgents}
          onTellAgents={(tell) => void saving.setTellAgents(tell)}
          share={saving.inTeam ? saving.share : null}
          openDecisions={(run?.view?.decisions ?? []).filter(teamPlanNeedsAnswer).length}
          onShare={(share) => void saving.setShare(share)}
          onSave={() => void saving.confirm()}
          onClose={saving.close}
          onOpenTasks={() =>
            void navigate({
              to: "/team",
              search: { environmentId: props.environmentId, projectId: props.projectId },
            })
          }
        />
      ) : null}
    </SidebarInset>
  );
}
