// team-layer: a project just made has no chat yet, so the sidebar would not show it at all. The few
// newest projects keep their place; older ones without chats stay out of the way. Pure.
const KEPT = 3;

export function newestProjectKeys(
  projects: ReadonlyArray<{
    readonly environmentId: string;
    readonly id: string;
    readonly createdAt: string;
    readonly isScratch?: true;
  }>,
): ReadonlySet<string> {
  return new Set(
    projects
      .filter((project) => !project.isScratch)
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, KEPT)
      .map((project) => `${project.environmentId}:${project.id}`),
  );
}
