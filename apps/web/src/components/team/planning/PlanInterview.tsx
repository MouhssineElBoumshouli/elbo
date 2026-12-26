// team-layer: the AI's questions before a plan, one at a time. Each has a suggestion, so nobody is
// stuck on one; earlier answers stay in view and can be changed.
import type { TeamPlanAskResult } from "@t3tools/contracts/teamPlanning";
import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Spinner } from "../../ui/spinner";
import { type PlanAnswered, YOU_CHOOSE } from "./planAnswers.logic";

export type InterviewState =
  | { readonly kind: "thinking" }
  | { readonly kind: "failed"; readonly message: string }
  | ({ readonly kind: "asking" } & TeamPlanAskResult);

export function PlanInterview(props: {
  readonly answered: ReadonlyArray<PlanAnswered>;
  readonly state: InterviewState;
  readonly onAnswer: (entry: PlanAnswered) => void;
  /** Goes back to this answer: it and the later ones are asked again. */
  readonly onChange: (index: number) => void;
  readonly onRetry: () => void;
  readonly onEnough: () => void;
}) {
  const { answered, state } = props;
  const question = state.kind === "asking" ? state.next : null;
  return (
    <div className="flex flex-col gap-4">
      {answered.length > 0 ? (
        <ul className="flex flex-col gap-2 text-sm" aria-label="Your answers">
          {answered.map((entry, index) => (
            <li key={entry.question} className="flex items-start gap-2">
              <CircleCheckIcon className="mt-0.5 size-4 shrink-0 text-success" />
              <span className="min-w-0 grow">
                <span className="block text-muted-foreground">{entry.question}</span>
                {entry.answer}
              </span>
              <Button
                size="xs"
                variant="ghost"
                disabled={state.kind === "thinking"}
                onClick={() => props.onChange(index)}
              >
                Change
              </Button>
            </li>
          ))}
          {answered.length > 1 ? (
            <li className="text-xs text-muted-foreground">
              Each question builds on the answers before it, so changing one asks the later ones
              again.
            </li>
          ) : null}
        </ul>
      ) : null}

      {state.kind === "thinking" ? (
        <p
          role="status"
          className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-5 text-sm"
        >
          <Spinner className="size-4" />
          {answered.length === 0 ? "Reading what you wrote…" : "Thinking about your answer…"}
        </p>
      ) : state.kind === "failed" ? (
        <Alert variant="warning">
          <CircleAlertIcon />
          <AlertTitle>The next question could not be asked</AlertTitle>
          <AlertDescription>
            <p>{state.message}</p>
            <div>
              <Button size="sm" onClick={props.onRetry}>
                Try again
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : question === null ? null : (
        <QuestionCard
          key={question.question}
          question={question}
          onAnswer={(answer) => props.onAnswer({ question: question.question, answer })}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="ghost" onClick={props.onEnough}>
          Enough questions
        </Button>
        {state.kind === "asking" && state.next !== null ? (
          <span className="text-sm text-muted-foreground">
            {state.left === 1
              ? "This is the last one."
              : `At most ${state.left - 1} more after this.`}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function QuestionCard(props: {
  readonly question: NonNullable<TeamPlanAskResult["next"]>;
  readonly onAnswer: (answer: string) => void;
}) {
  const { question } = props;
  const [own, setOwn] = useState("");
  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-5"
      aria-label={question.question}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{question.question}</h2>
        {question.why ? <p className="text-sm text-muted-foreground">{question.why}</p> : null}
      </div>
      <div className="flex flex-col items-start gap-2">
        {question.options.map((option) => (
          <Button
            key={option}
            variant="outline"
            size="multiline"
            className="max-w-full text-start"
            onClick={() => props.onAnswer(option)}
          >
            {option}
            {option === question.suggestion ? <Badge variant="info">Suggested</Badge> : null}
          </Button>
        ))}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (own.trim()) props.onAnswer(own.trim());
        }}
      >
        <Input
          className="min-w-52 grow"
          placeholder="Or say it in your own words"
          aria-label="Your own answer"
          value={own}
          onChange={(event) => setOwn(event.target.value)}
        />
        <Button type="submit" disabled={!own.trim()}>
          Answer
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            props.onAnswer(
              question.suggestion ? `${YOU_CHOOSE} (${question.suggestion})` : YOU_CHOOSE,
            )
          }
        >
          I don't know
        </Button>
      </form>
    </section>
  );
}
