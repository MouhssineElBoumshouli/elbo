// team-layer: the small pieces Team home / Today is built from.
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";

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
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="grow text-sm font-semibold text-foreground">{props.title}</h2>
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

/** What changed since the person last looked; nothing when nothing did. */
export function CatchUp(props: {
  readonly title: string;
  readonly sentences: ReadonlyArray<string>;
}) {
  if (props.sentences.length === 0) return null;
  return (
    <div data-team-catch-up className="text-xs">
      <span className="font-medium text-foreground">{props.title}</span>
      <ul className="mt-1.5 list-disc space-y-1 ps-5 text-muted-foreground">
        {props.sentences.map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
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
  readonly projectFolder: string | null;
}) {
  return (
    <Section title="Notes">
      {props.team === null ? (
        <Muted>This project is still being opened. Notes show here in a moment.</Muted>
      ) : (
        <TeamNotes
          environmentId={props.environmentId}
          team={props.team}
          pathPrefix={props.pathPrefix}
          projectFolder={props.projectFolder}
        />
      )}
    </Section>
  );
}
