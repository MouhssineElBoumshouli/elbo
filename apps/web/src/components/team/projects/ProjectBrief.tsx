// team-layer: the project page's side column (PROJECTS_PLAN.md slice 1): the instructions every
// chat follows and the decisions made so far, from the team's `.team` folder.
import type { TeamProjectOverviewResult } from "@t3tools/contracts/teamProjects";
import { useState } from "react";

import ChatMarkdown from "../../ChatMarkdown";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Muted, Section } from "../TeamHomeParts";
import type { ProjectOverviewState } from "./useProjectOverview";

const SHORT_INSTRUCTIONS = 600;
/** The section already has a title, so the rulebook's own first heading would repeat it. */
const withoutFirstHeading = (text: string) => text.replace(/^\s*# .*\n+/u, "");
const SHORT_DECISIONS = 6;

/** The goal line under the project's name; nothing until a plan says what the project is for. */
export function ProjectGoal(props: { readonly overview: TeamProjectOverviewResult | null }) {
  const overview = props.overview;
  if (overview === null || overview.goal === null) return null;
  const facts = [
    overview.lead === null ? null : `Lead: ${overview.lead}`,
    overview.deadline === null ? null : `Due ${overview.deadline}`,
  ].filter((fact) => fact !== null);
  return (
    <div className="flex min-w-0 flex-col gap-1" data-project-goal="">
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        <span className="font-medium text-foreground">Goal:</span> {overview.goal}
      </p>
      {facts.length > 0 ? (
        <p className="text-xs text-muted-foreground">{facts.join(" · ")}</p>
      ) : null}
    </div>
  );
}

function Instructions(props: { readonly text: string | null }) {
  const [open, setOpen] = useState(false);
  if (props.text === null) {
    return <Muted>No instructions yet. They appear once the project&apos;s plan is saved.</Muted>;
  }
  const long = props.text.length > SHORT_INSTRUCTIONS;
  return (
    <div className="flex flex-col gap-2">
      <div className={long && !open ? "max-h-56 overflow-hidden mask-b-from-80%" : undefined}>
        <ChatMarkdown
          text={withoutFirstHeading(props.text)}
          cwd={undefined}
          headingLevelOffset={2}
          className="text-xs [&_:is(h2,h3,h4,h5)]:mt-3! [&_:is(h2,h3,h4,h5)]:mb-1! [&_:is(h2,h3,h4,h5)]:text-xs!"
        />
      </div>
      {long ? (
        <Button size="xs" variant="ghost" onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show all"}
        </Button>
      ) : null}
    </div>
  );
}

/** "28 Sept 2026" in the person's own style, from the file's "2026-09-28". */
function dayLabel(day: string | null): string | null {
  const at = day === null ? Number.NaN : Date.parse(day);
  if (Number.isNaN(at)) return day;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(at);
}

function Decisions(props: { readonly decisions: TeamProjectOverviewResult["decisions"] }) {
  const [open, setOpen] = useState(false);
  if (props.decisions.length === 0) return <Muted>No decisions yet.</Muted>;
  const shown = open ? props.decisions : props.decisions.slice(0, SHORT_DECISIONS);
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {shown.map((decision) => {
          const byline = [decision.who === "unknown" ? null : decision.who, dayLabel(decision.date)]
            .filter((part) => part !== null)
            .join(", ");
          return (
            <li key={decision.file} className="flex flex-col gap-0.5 text-xs">
              <span className="flex items-start gap-2 text-foreground">
                <span className="min-w-0 grow">
                  {decision.picked ? `${decision.title}: ${decision.picked}` : decision.title}
                </span>
                {decision.status === "proposed" ? <Badge variant="warning">Voting</Badge> : null}
              </span>
              {byline ? (
                <span className="wrap-anywhere text-2xs text-muted-foreground">{byline}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {props.decisions.length > SHORT_DECISIONS ? (
        <Button size="xs" variant="ghost" onClick={() => setOpen(!open)}>
          {open ? "Show fewer" : `Show all ${props.decisions.length}`}
        </Button>
      ) : null}
    </div>
  );
}

function ProjectBrief(props: { readonly state: ProjectOverviewState }) {
  const { state } = props;
  if (state.kind === "failed") {
    return (
      <Section title="Instructions for every chat">
        <Muted>{state.error}</Muted>
      </Section>
    );
  }
  const overview = state.kind === "ready" ? state.overview : null;
  return (
    <>
      <Section
        title="Decisions so far"
        {...(overview && overview.decisions.length > 0
          ? { aside: String(overview.decisions.length) }
          : {})}
      >
        {overview === null ? <Muted>Loading…</Muted> : <Decisions decisions={overview.decisions} />}
      </Section>
      <Section title="Instructions for every chat">
        {overview === null ? (
          <Muted>Loading…</Muted>
        ) : (
          <Instructions text={overview.instructions} />
        )}
      </Section>
    </>
  );
}

/** The parts on the left, the brief on the right; on a narrow window the brief goes under. */
export function ProjectColumns(props: {
  readonly state: ProjectOverviewState | null;
  /** Who is on the project, above the brief. */
  readonly people?: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  if (props.state === null) return <>{props.children}</>;
  return (
    <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="flex min-w-0 flex-col gap-8">{props.children}</div>
      <aside className="flex min-w-0 flex-col gap-8" aria-label="Project brief">
        {props.people}
        <ProjectBrief state={props.state} />
      </aside>
    </div>
  );
}
