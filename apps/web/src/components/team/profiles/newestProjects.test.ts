import { expect, it } from "vite-plus/test";

import { newestProjectKeys } from "./newestProjects";

it("keeps the three newest projects, never the one for chats without a project", () => {
  const project = (id: string, createdAt: string) => ({ environmentId: "pc", id, createdAt });
  const keys = newestProjectKeys([
    project("old", "2026-01-01"),
    project("new", "2026-04-01"),
    project("mid", "2026-02-01"),
    { ...project("none", "2026-05-01"), isScratch: true as const },
    project("late", "2026-03-01"),
  ]);
  expect([...keys]).toEqual(["pc:new", "pc:late", "pc:mid"]);
});
