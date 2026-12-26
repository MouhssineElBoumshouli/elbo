import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import { pullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";
import { teamPullRequestSearch } from "./teamPullRequests";

it("lists only the team project, with merged pull requests", () => {
  const project = {
    environmentId: EnvironmentId.make("env"),
    projectId: ProjectId.make("shop"),
  };
  const search = teamPullRequestSearch(project);
  expect(search).toMatchObject({ ...project, state: "all", involvement: "all" });
  expect(pullRequestListPreferences(search)).toEqual(search);
});
