import { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { TeamPlanBrief } from "@t3tools/contracts/teamPlanning";
import { expect, it } from "vite-plus/test";

import { parseDecision } from "../../mcp/toolkits/team/memory.ts";
import { TEAM_RULEBOOK_TEMPLATE } from "../TeamProjectFiles.ts";
import { INSTRUCTIONS_MAX_CHARS, projectOverview } from "./projectOverview.ts";

const brief = {
  what: "  A study planner for our class  ",
  users: "students",
  mustHaves: [],
  niceToHaves: [],
  deadline: "in 3 weeks",
  deadlineDays: 21,
  people: [],
  budget: "",
  outsideRules: [],
  ai: "",
  feel: "",
  notes: "",
  lead: "Sam",
} satisfies TeamPlanBrief;

const decision = (file: string, front: string, body = "Picked: Postgres.") =>
  parseDecision(`.team/decisions/${file}`, `---\n${front}\n---\n\n${body}\n`);

it("reads the goal, lead and deadline from the plan's brief, beside the coordinator", () => {
  const result = projectOverview({
    planText: JSON.stringify({ brief, plan: { anything: true } }),
    rulebook: null,
    decisions: [],
    coordinatorThreadId: ThreadId.make("chat-1"),
  });
  expect(result).toMatchObject({
    goal: "A study planner for our class",
    lead: "Sam",
    deadline: "in 3 weeks",
    instructions: null,
    coordinatorThreadId: "chat-1",
  });
});

it("leaves the goal out when there is no plan or it does not read", () => {
  for (const planText of [null, "not json", JSON.stringify({ brief: { what: 3 } })]) {
    expect(
      projectOverview({ planText, rulebook: null, decisions: [], coordinatorThreadId: null }),
    ).toMatchObject({
      goal: null,
      lead: null,
      deadline: null,
    });
  }
});

it("treats a unit without an amount as no deadline", () => {
  const deadlineOf = (deadline: string) =>
    projectOverview({
      planText: JSON.stringify({ brief: { ...brief, deadline } }),
      rulebook: null,
      decisions: [],
      coordinatorThreadId: null,
    }).deadline;
  expect(deadlineOf(" weeks")).toBe(null);
  expect(deadlineOf("end of the term")).toBe("end of the term");
});

it("reads what was picked, without the other options or doubled periods", () => {
  const { decisions } = projectOverview({
    planText: null,
    rulebook: null,
    decisions: [
      decision(
        "0001-ai.md",
        "title: AI",
        "Picked: Use plain lists.. Also looked at: Add AI suggestions..",
      ),
    ],
    coordinatorThreadId: null,
  });
  expect(decisions[0]).toMatchObject({ title: "AI", picked: "Use plain lists" });
});

it("cuts a very long rulebook and drops an empty one", () => {
  const long = projectOverview({
    planText: null,
    rulebook: "x".repeat(INSTRUCTIONS_MAX_CHARS + 50),
    decisions: [],
    coordinatorThreadId: null,
  }).instructions;
  expect(long?.length).toBe(INSTRUCTIONS_MAX_CHARS + 1);
  expect(long?.endsWith("…")).toBe(true);
  expect(
    projectOverview({ planText: null, rulebook: " \n ", decisions: [], coordinatorThreadId: null })
      .instructions,
  ).toBe(null);
});

it("lists decisions in force, newest first, and skips replaced ones", () => {
  const result = projectOverview({
    planText: null,
    rulebook: null,
    decisions: [
      decision("0001-database.md", "title: Use Postgres\nauthor: Sam\ndate: 2026-12-01"),
      decision("0002-hosting.md", "title: Host on Fly\nstatus: replaced by 0003"),
      decision("0003-hosting.md", "title: Host on Render\nstatus: proposed\nauthor: Lee"),
      decision("0004-no-title.md", "author: Kim", "# Tabs, not spaces\n\nWhy."),
    ],
    coordinatorThreadId: null,
  });
  expect(result.decisions).toEqual([
    {
      title: "Tabs, not spaces",
      picked: null,
      file: ".team/decisions/0004-no-title.md",
      status: "active",
      who: "Kim",
      date: null,
    },
    {
      title: "Host on Render",
      picked: "Postgres",
      file: ".team/decisions/0003-hosting.md",
      status: "proposed",
      who: "Lee",
      date: null,
    },
    {
      title: "Use Postgres",
      picked: "Postgres",
      file: ".team/decisions/0001-database.md",
      status: "active",
      who: "Sam",
      date: "2026-12-01",
    },
  ]);
});

it("shows no instructions while the rulebook is still the empty form", () => {
  const read = (rulebook: string) =>
    projectOverview({ planText: null, rulebook, decisions: [], coordinatorThreadId: null })
      .instructions;
  expect(read(TEAM_RULEBOOK_TEMPLATE)).toBeNull();
  expect(read(`${TEAM_RULEBOOK_TEMPLATE}\nNever edit the logo.`)).toContain("Never edit the logo.");
});
