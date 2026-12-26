// team-layer: a team project's pull request list.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import type { PullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";

/**
 * The list a teammate means by "our pull requests": this project's alone, finished ones included.
 * The remembered filters cover every project on the computer and only open ones, which buried a
 * teammate's merged pull request under those of unrelated repositories.
 */
export const teamPullRequestSearch = (project: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}): PullRequestListPreferences => ({
  involvement: "all",
  state: "all",
  environmentId: project.environmentId,
  projectId: project.projectId,
  sort: "updated",
});
