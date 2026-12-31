// team-layer: everything before a plan is written: describe the project, answer the AI's questions
// one at a time, check the size, and start the writing.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamMember } from "@t3tools/contracts/team";
import type { TeamPlanSize } from "@t3tools/contracts/teamPlanning";
import { useRef, useState } from "react";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { briefFromAnswers, type PlanAnswers, suggestedSize } from "./planAnswers.logic";
import { failureText } from "../failureToast";
import { type InterviewState, PlanInterview } from "./PlanInterview";
import { PlanLater } from "./PlanLater";
import { PlanQuestions, PlanWhat } from "./PlanQuestions";
import { PlanSizeCheck } from "./PlanSteps";
import type { PlanDraft } from "./usePlanDraft";

type Step = "start" | "describe" | "questions" | "size";

export function PlanBefore(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly fresh: boolean;
  readonly members: ReadonlyArray<TeamMember> | null;
  readonly draft: PlanDraft;
  /** Straight to a chat, with what was written so far already in its message box. */
  readonly onSkip: (written: string) => void;
  readonly onStarted: (runId: string) => Promise<void>;
}) {
  const { environmentId, projectId, draft } = props;
  const { answers, setAnswers } = draft;
  const start = useAtomCommand(teamPlanning.start, { reportFailure: false });
  const askNext = useAtomCommand(teamPlanning.ask, { reportFailure: false });
  const [step, setStep] = useState<Step>(
    props.fresh && answers.what.trim() === "" ? "start" : "describe",
  );
  const [interview, setInterview] = useState<InterviewState>({ kind: "thinking" });
  const [size, setSize] = useState<TeamPlanSize | null>(null);
  const [busy, setBusy] = useState(false);
  // Only the newest question counts: an answer changed or skipped meanwhile drops the older reply.
  const asked = useRef(0);

  const described = answers.what.trim() !== "";
  const skip = () => props.onSkip(answers.what.trim());
  const brief = briefFromAnswers(answers, draft.lead);
  const suggested = suggestedSize(brief);

  const ask = async (from: PlanAnswers) => {
    const turn = ++asked.current;
    setStep("questions");
    setInterview({ kind: "thinking" });
    const result = await askNext({
      environmentId,
      input: { projectId, brief: briefFromAnswers(from, draft.lead) },
    });
    if (turn !== asked.current) return;
    if (result._tag === "Failure") {
      setInterview({ kind: "failed", message: failureText(result) });
    } else if (result.value.next === null) {
      setStep("size");
    } else {
      setInterview({ kind: "asking", ...result.value });
    }
  };

  const answerWith = (answered: PlanAnswers["answered"]) => {
    const next = { ...answers, answered };
    setAnswers(next);
    void ask(next);
  };

  const leaveQuestions = (to: Step) => {
    asked.current++;
    setStep(to);
  };

  const write = async () => {
    setBusy(true);
    const result = await start({
      environmentId,
      input: { projectId, brief, size: size ?? suggested, answers: JSON.stringify(answers) },
    });
    setBusy(false);
    if (result._tag === "Failure") {
      toastManager.add({
        type: "error",
        title: "Could not start the plan",
        description: failureText(result),
      });
      return;
    }
    draft.clear();
    await props.onStarted(result.value.runId);
  };

  if (step === "start") {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <PlanWhat autoFocus answers={answers} onChange={setAnswers} />
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={!described} onClick={() => setStep("describe")}>
            Plan it first
          </Button>
          <Button variant="outline" onClick={skip}>
            Start building
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          A plan takes a few minutes and suits group work or a big project. For something small,
          start building.
        </p>
      </div>
    );
  }
  if (step === "describe") {
    return (
      <>
        <PlanQuestions answers={answers} members={props.members} onChange={setAnswers} />
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!described} onClick={() => void ask(answers)}>
            Next
          </Button>
          <Button variant="ghost" onClick={skip}>
            Skip and start building
          </Button>
          <span className="text-sm text-muted-foreground">
            Next come a few questions, one at a time. "I don't know" is a fine answer.
          </span>
        </div>
        {props.fresh ? null : (
          <div className="max-w-3xl">
            <PlanLater environmentId={environmentId} projectId={projectId} />
          </div>
        )}
      </>
    );
  }
  if (step === "questions") {
    return (
      <>
        <PlanInterview
          answered={answers.answered}
          state={interview}
          onAnswer={(entry) => answerWith([...answers.answered, entry])}
          onChange={(index) => answerWith(answers.answered.slice(0, index))}
          onRetry={() => void ask(answers)}
          onEnough={() => leaveQuestions("size")}
        />
        <div>
          <Button size="sm" variant="ghost" onClick={() => leaveQuestions("describe")}>
            Back to the description
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <PlanSizeCheck
        brief={brief}
        suggested={suggested}
        size={size ?? suggested}
        onSize={setSize}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button autoFocus disabled={busy} onClick={() => void write()}>
          Write the plan
        </Button>
        <Button variant="ghost" onClick={() => setStep("describe")}>
          Back to the description
        </Button>
        <span className="text-sm text-muted-foreground">
          The AI makes the technical choices and a second check looks for mistakes.
        </span>
      </div>
    </>
  );
}
