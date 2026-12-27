// team-layer: the first planning screen: what it is, when it is due, and who is in the group. The AI
// asks for anything else it needs, one question at a time (PlanInterview.tsx).
import type { TeamMember } from "@t3tools/contracts/team";
import type { ReactNode } from "react";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { Textarea } from "../../ui/textarea";
import { Toggle } from "../../ui/toggle";
import {
  type DeadlineUnit,
  hoursPerWeek,
  type PlanAnswers,
  type PlanPersonAnswer,
} from "./planAnswers.logic";

const UNITS: ReadonlyArray<DeadlineUnit> = ["days", "weeks", "months"];
const NOT_IN_ELBO = "not-in-elbo";

function Part(props: {
  readonly title: string;
  readonly hint?: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2" aria-label={props.title}>
      <h2 className="text-sm font-semibold">
        {props.title}
        {props.hint ? (
          <span className="font-normal text-muted-foreground"> {props.hint}</span>
        ) : null}
      </h2>
      {props.children}
    </section>
  );
}

function PersonRow(props: {
  readonly person: PlanPersonAnswer;
  readonly index: number;
  readonly members: ReadonlyArray<TeamMember> | null;
  readonly perWeek: boolean;
  readonly onChange: (person: PlanPersonAnswer) => void;
  readonly onRemove: () => void;
}) {
  const { person } = props;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {props.members === null ? null : (
        <>
          <Select
            value={person.memberId ?? NOT_IN_ELBO}
            onValueChange={(value) => {
              const member = props.members?.find((entry) => entry.memberId === value);
              props.onChange(
                member === undefined
                  ? { ...person, memberId: null, name: "" }
                  : { ...person, memberId: member.memberId, name: member.displayName },
              );
            }}
          >
            <SelectTrigger size="sm" className="w-44" aria-label={`Person ${props.index + 1}`}>
              <SelectValue>
                {person.memberId === null ? "Not in Elbo yet" : person.name}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {props.members.map((member) => (
                <SelectItem key={member.memberId} value={member.memberId}>
                  {member.displayName}
                </SelectItem>
              ))}
              <SelectItem value={NOT_IN_ELBO}>Not in Elbo yet</SelectItem>
            </SelectPopup>
          </Select>
          {person.memberId === null ? (
            <Input
              size="sm"
              className="w-36"
              placeholder="Their name"
              aria-label={`Person ${props.index + 1} name`}
              value={person.name}
              onChange={(event) => props.onChange({ ...person, name: event.target.value })}
            />
          ) : null}
        </>
      )}
      <Input
        size="sm"
        className="w-64"
        placeholder="A bit of Python, never coded…"
        aria-label={`${person.name || `Person ${props.index + 1}`} knows`}
        value={person.skills}
        onChange={(event) => props.onChange({ ...person, skills: event.target.value })}
      />
      <Input
        size="sm"
        type="number"
        min={0}
        className="w-24"
        aria-label={`${person.name || `Person ${props.index + 1}`} hours ${props.perWeek ? "a week" : "in total"}`}
        value={person.hours}
        onChange={(event) => props.onChange({ ...person, hours: event.target.value })}
      />
      <span className="text-xs text-muted-foreground">
        {props.perWeek ? "hours a week" : "hours in total"}
      </span>
      {props.members !== null ? (
        <Button size="xs" variant="ghost" onClick={props.onRemove}>
          Remove
        </Button>
      ) : null}
    </div>
  );
}

export function PlanWhat(props: {
  readonly answers: PlanAnswers;
  readonly autoFocus?: boolean;
  readonly onChange: (answers: PlanAnswers) => void;
}) {
  return (
    <Textarea
      rows={4}
      autoFocus={props.autoFocus}
      data-team-takes-focus={props.autoFocus ? "" : undefined}
      placeholder="For example: a quiz page about Morocco for my history class"
      value={props.answers.what}
      aria-label="What are you making"
      onChange={(event) => props.onChange({ ...props.answers, what: event.target.value })}
    />
  );
}

export function PlanQuestions(props: {
  readonly answers: PlanAnswers;
  /** The Elbo team's members, or null for a solo project (just you). */
  readonly members: ReadonlyArray<TeamMember> | null;
  readonly onChange: (answers: PlanAnswers) => void;
}) {
  const { answers } = props;
  const set = (patch: Partial<PlanAnswers>) => props.onChange({ ...answers, ...patch });
  return (
    <div className="flex max-w-3xl flex-col gap-5 rounded-xl border border-border/70 bg-card p-5">
      <Part title="Tell it like you would tell a friend">
        <PlanWhat answers={answers} onChange={props.onChange} />
      </Part>
      <Part title="When is it due?" hint="Leave it empty if there is no date.">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            size="sm"
            type="number"
            min={1}
            className="w-24"
            aria-label="Deadline amount"
            value={answers.deadlineAmount}
            onChange={(event) => set({ deadlineAmount: event.target.value.replace("-", "") })}
          />
          {UNITS.map((unit) => (
            <Toggle
              key={unit}
              variant="outline"
              size="sm"
              pressed={answers.deadlineUnit === unit}
              onPressedChange={(on) => on && set({ deadlineUnit: unit })}
            >
              {unit}
            </Toggle>
          ))}
        </div>
      </Part>
      <Part
        title={
          props.members === null
            ? "What can you do already, and how much time do you have?"
            : "Who is in the group, what can they do, and how much time do they have?"
        }
        hint="A guess is fine."
      >
        {answers.people.map((person, index) => (
          <PersonRow
            // A row is a slot the person fills in; its place is its identity.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            person={person}
            index={index}
            members={props.members}
            perWeek={hoursPerWeek(answers)}
            onChange={(next) =>
              set({ people: answers.people.map((item, at) => (at === index ? next : item)) })
            }
            onRemove={() => set({ people: answers.people.filter((_, at) => at !== index) })}
          />
        ))}
        {props.members !== null ? (
          <div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                set({
                  people: [...answers.people, { name: "", memberId: null, skills: "", hours: "" }],
                })
              }
            >
              Add a person
            </Button>
          </div>
        ) : null}
      </Part>
    </div>
  );
}
