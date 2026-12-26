import "~/index.css";
import type { TeamProjectOverviewResult } from "@t3tools/contracts/teamProjects";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../../test/render";
import { ProjectColumns, ProjectGoal } from "./ProjectBrief";

const overview: TeamProjectOverviewResult = {
  goal: "A website for the robotics club where members sign up for events.",
  lead: "Sam",
  deadline: "in 3 weeks",
  instructions: `Plain HTML and CSS, no frameworks.\n\n${"Keep pages light. ".repeat(60)}`,
  decisions: Array.from({ length: 8 }, (_, index) => ({
    title: `Decision ${8 - index}`,
    file: `.team/decisions/000${8 - index}.md`,
    status: index === 0 ? ("proposed" as const) : ("active" as const),
    who: index === 1 ? "unknown" : "Sam",
    date: index === 2 ? "2026-12-01" : null,
  })),
  coordinatorThreadId: null,
};

it("shows the goal with its lead and deadline", async () => {
  await render(<ProjectGoal overview={overview} />);
  await expect.element(page.getByText(`Goal: ${overview.goal}`)).toBeVisible();
  await expect.element(page.getByText("Lead: Sam · Due in 3 weeks")).toBeVisible();
});

it("shows nothing for a project without a goal", async () => {
  const screen = await render(<ProjectGoal overview={{ ...overview, goal: null }} />);
  expect(screen.container.querySelector("[data-project-goal]")).toBeNull();
});

it("puts instructions and decisions beside the parts, short until opened", async () => {
  await render(
    <ProjectColumns state={{ kind: "ready", overview }}>
      <p>Parts go here</p>
    </ProjectColumns>,
  );
  await expect.element(page.getByText("Parts go here")).toBeVisible();
  await expect.element(page.getByRole("complementary", { name: "Project brief" })).toBeVisible();
  await expect.element(page.getByText("Voting")).toBeVisible();
  expect(page.getByText(/^Decision \d$/).elements()).toHaveLength(6);
  await userEvent.click(page.getByRole("button", { name: "Show all 8" }));
  expect(page.getByText(/^Decision \d$/).elements()).toHaveLength(8);
  await userEvent.click(page.getByRole("button", { name: "Show all", exact: true }));
  await expect.element(page.getByRole("button", { name: "Show less" })).toBeVisible();
});

it("says why when the project's files can't be read", async () => {
  await render(
    <ProjectColumns state={{ kind: "failed", error: "This team's project is not open." }}>
      <p>Parts</p>
    </ProjectColumns>,
  );
  await expect.element(page.getByText("This team's project is not open.")).toBeVisible();
});

it("leaves a solo project's page as it was", async () => {
  const screen = await render(
    <ProjectColumns state={null}>
      <p>Solo</p>
    </ProjectColumns>,
  );
  expect(screen.container.querySelector("aside")).toBeNull();
});
