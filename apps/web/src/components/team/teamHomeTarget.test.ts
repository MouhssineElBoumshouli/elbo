// team-layer: which project the Team home / Today entries open.
import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { describe, expect, it } from "vite-plus/test";

import { pickHomeProject, teamHomeTarget } from "./teamHomeTarget";

const ref = (projectId: string) => ({
  environmentId: EnvironmentId.make("env"),
  projectId: ProjectId.make(projectId),
});

describe("teamHomeTarget", () => {
  it("opens a new unsent chat's project, not the first project", () => {
    expect(teamHomeTarget({ thread: null, draft: ref("draft"), fallback: ref("first") })).toEqual(
      ref("draft"),
    );
  });

  it("prefers the open chat, then the page's own project, then the fallback", () => {
    expect(teamHomeTarget({ thread: ref("chat"), draft: ref("draft"), page: ref("page") })).toEqual(
      ref("chat"),
    );
    expect(
      teamHomeTarget({ thread: null, draft: null, page: ref("page"), fallback: ref("first") }),
    ).toEqual(ref("page"));
    expect(teamHomeTarget({ thread: null, draft: null, fallback: ref("first") })).toEqual(
      ref("first"),
    );
    expect(teamHomeTarget({ thread: null, draft: null })).toEqual({});
  });
});

describe("pickHomeProject", () => {
  const id = (value: string) => ProjectId.make(value);
  const [scratch, plain, team] = [{ id: id("scratch") }, { id: id("plain") }, { id: id("team") }];
  const pick = (requested: string | undefined, projects = [scratch, plain, team]) =>
    pickHomeProject({
      requestedId: requested === undefined ? undefined : id(requested),
      projects,
      isScratch: (project) => project.id === scratch.id,
      inTeamFeed: new Set([team.id]),
    })?.id;

  it("opens the project asked for, and a team project when none is", () => {
    expect(pick("plain")).toBe("plain");
    expect(pick(undefined)).toBe("team");
    expect(pick("archived")).toBeUndefined();
  });

  it("opens the scratch folder only when there is no real project", () => {
    expect(pick("scratch")).toBe("team");
    expect(pick("scratch", [scratch, plain])).toBe("plain");
    expect(pick("scratch", [scratch])).toBe("scratch");
    expect(pick(undefined, [])).toBeUndefined();
  });
});
