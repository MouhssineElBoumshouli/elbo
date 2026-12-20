// team-layer: the small pieces Team home / Today is built from.
import type { EnvironmentId, TeamFeedTeam } from "@t3tools/contracts";

import { cn } from "~/lib/utils";

import { TeamNotes } from "./TeamNotes";

const MAX_PATHS = 3;

export const pathList = (paths: ReadonlyArray<string>) =>
  paths.length === 0
    ? null
    : `${paths.slice(0, MAX_PATHS).join(", ")}${paths.length > MAX_PATHS ? ` +${paths.length - MAX_PATHS}` : ""}`;

export function Section(props: {
  readonly title: string;
  readonly aside?: string;
  readonly action?: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/75 bg-card/55 p-4">
      <div className="flex items-center gap-2">
        <h2 className="grow text-sm font-medium tracking-tight text-foreground">{props.title}</h2>
        {props.aside ? (
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {props.aside}
          </span>
        ) : null}
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

export function MetricCard(props: {
  readonly label: string;
  readonly value: string | number;
  readonly detail: string;
  readonly tone?: "default" | "active" | "warning";
  readonly icon: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl border bg-card/55 px-3.5 py-3",
        props.tone === "warning"
          ? "border-warning/40 bg-warning/5"
          : props.tone === "active"
            ? "border-primary/35 bg-primary/5"
            : "border-border/75",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{props.label}</span>
        {props.icon}
      </div>
      <div className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
        {props.value}
      </div>
      <div className="truncate text-2xs text-muted-foreground">{props.detail}</div>
    </div>
  );
}

export function Muted(props: { readonly children: React.ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{props.children}</p>;
}

/** Notes for the team, or to future you (UI_PLAN.md slice 4, part 2). */
export function NotesSection(props: {
  readonly environmentId: EnvironmentId;
  readonly team: TeamFeedTeam | null;
  readonly pathPrefix: string;
}) {
  return (
    <Section title="Notes">
      {props.team === null ? (
        <Muted>Notes appear once this project&apos;s workspace state is initialized.</Muted>
      ) : (
        <TeamNotes
          environmentId={props.environmentId}
          team={props.team}
          pathPrefix={props.pathPrefix}
        />
      )}
    </Section>
  );
}
