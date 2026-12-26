// team-layer: which project the Team home / Today entries open (team/UI_PLAN.md slice 4).
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

interface ProjectRef {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}

/**
 * The project Team home / Today shows: the one asked for, else a real project with a team or
 * notes, else any real project. The scratch folder only when there is nothing else.
 */
export function pickHomeProject<Project extends { readonly id: ProjectId }>(input: {
  readonly requestedId: ProjectId | undefined;
  readonly projects: ReadonlyArray<Project>;
  readonly isScratch: (project: Project) => boolean;
  readonly inTeamFeed: ReadonlySet<ProjectId>;
}): Project | null {
  const real = input.projects.filter((project) => !input.isScratch(project));
  return (
    real.find((project) => project.id === input.requestedId) ??
    real.find((project) => input.inTeamFeed.has(project.id)) ??
    real[0] ??
    input.projects.find((project) => project.id === input.requestedId) ??
    input.projects[0] ??
    null
  );
}

/**
 * The open chat's project, a new unsent chat's included; else the page's own
 * (on `/team` itself); else the fallback. Empty lets the page pick one.
 */
export function teamHomeTarget(input: {
  readonly thread: ProjectRef | null | undefined;
  readonly draft: ProjectRef | null | undefined;
  readonly page?: Partial<ProjectRef>;
  readonly fallback?: ProjectRef | null;
}): Partial<ProjectRef> {
  const chat = input.thread ?? input.draft;
  if (chat) return { environmentId: chat.environmentId, projectId: chat.projectId };
  if (input.page?.environmentId !== undefined && input.page.projectId !== undefined) {
    return { environmentId: input.page.environmentId, projectId: input.page.projectId };
  }
  return input.fallback
    ? { environmentId: input.fallback.environmentId, projectId: input.fallback.projectId }
    : {};
}
