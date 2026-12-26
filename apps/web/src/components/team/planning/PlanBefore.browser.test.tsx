import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { TeamMemberId } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamPlanDecision } from "@t3tools/contracts/teamPlanning";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { render } from "../../../../test/render";

const { askMock, startMock } = vi.hoisted(() => ({ askMock: vi.fn(), startMock: vi.fn() }));
vi.mock("~/state/teamPlanning", () => ({
  teamPlanning: { ask: { label: "ask" }, start: { label: "start" } },
}));
vi.mock("~/state/use-atom-command", () => ({
  useAtomCommand: (command: { label: string }) => (command.label === "ask" ? askMock : startMock),
}));
vi.mock("./PlanLater", () => ({ PlanLater: () => null }));

import { PlanBefore } from "./PlanBefore";
import { PlanDecisions } from "./PlanDecisions";
import { usePlanDraft } from "./usePlanDraft";

const ME = TeamMemberId.make("me");
const team = {
  solo: false,
  me: ME,
  members: [
    { memberId: ME, displayName: "Omar" },
    { memberId: TeamMemberId.make("sara"), displayName: "Sara" },
  ],
} as unknown as TeamFeedTeam;
const projectId = ProjectId.make("club-shop");
const onStarted = vi.fn(async () => {});

function Screen() {
  const draft = usePlanDraft(projectId, team);
  return (
    <div className="flex w-[860px] flex-col gap-4 bg-background p-4 text-foreground">
      <PlanBefore
        environmentId={EnvironmentId.make("local")}
        projectId={projectId}
        fresh={false}
        members={team.members}
        draft={draft}
        onSkip={() => {}}
        onStarted={onStarted}
      />
    </div>
  );
}

const asking = (question: string, left: number) =>
  AsyncResult.success({
    next: {
      question,
      why: "Accounts add about two days.",
      suggestion: "No account",
      options: ["No account", "Yes, with their email"],
    },
    left,
  });

it("asks one question at a time from the last answer, then writes the plan", async () => {
  localStorage.clear();
  vi.clearAllMocks();
  await page.viewport(900, 760);
  startMock.mockResolvedValue(AsyncResult.success({ runId: "run-1" }));
  askMock
    .mockResolvedValueOnce(asking("Should people need an account?", 5))
    .mockResolvedValueOnce(asking("Who looks at it at the end?", 4))
    .mockResolvedValueOnce(AsyncResult.success({ next: null, left: 3 }));
  await using screen = await render(<Screen />);

  await userEvent.fill(
    screen.getByRole("textbox", { name: "What are you making" }),
    "A small shop for our school club",
  );
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await expect.element(screen.getByText("Should people need an account?")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: /No account/ }).first());
  await expect.element(screen.getByText("Who looks at it at the end?")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "I don't know" }));
  await userEvent.click(screen.getByRole("button", { name: "Write the plan" }));

  await expect.poll(() => onStarted.mock.calls).toEqual([["run-1"]]);
  const { brief } = startMock.mock.calls[0]![0].input;
  expect(brief).toMatchObject({
    lead: "Omar",
    what: "A small shop for our school club",
    answered: [
      { question: "Should people need an account?", answer: "No account" },
      {
        question: "Who looks at it at the end?",
        answer: "I don't know, you choose (No account)",
      },
    ],
  });
  expect(brief.people.map((person: { name: string }) => person.name)).toEqual(["Omar", "Sara"]);
  expect(localStorage.length).toBe(0);
});

it("a failed question can be tried again or skipped", async () => {
  localStorage.clear();
  vi.clearAllMocks();
  askMock.mockResolvedValue(AsyncResult.fail(new Error("Codex is out of usage.")));
  await using screen = await render(<Screen />);
  await userEvent.fill(screen.getByRole("textbox", { name: "What are you making" }), "A shop");
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await expect.poll(() => askMock.mock.calls.length).toBe(2);
  await userEvent.click(screen.getByRole("button", { name: "Enough questions" }));
  await expect.element(screen.getByRole("button", { name: "Write the plan" })).toBeVisible();
});

const decision = (fields: Partial<TeamPlanDecision>): TeamPlanDecision => ({
  number: "0001",
  title: "Accounts",
  question: "",
  explain: "",
  picked: "No account",
  options: ["No account", "Email accounts"],
  why: "The club is small.",
  rule: "",
  main: true,
  status: "open",
  advice: "",
  risk: "",
  history: [],
  ...fields,
});

it("asks only what the lead can judge, and explains what the AI chose", async () => {
  const onDecide = vi.fn(async () => true);
  const decisions = [
    decision({ question: "Should people need an account? It adds about two days." }),
    decision({
      number: "0002",
      title: "Database",
      picked: "SQLite",
      options: ["SQLite", "PostgreSQL"],
      why: "One file, nothing to run.",
      explain: "It is like one notebook on the shelf instead of a whole library.",
    }),
  ];
  const shared = { decisions, writer: "Codex", answering: null, busy: false, onDecide };
  await using screen = await render(
    <div className="flex w-[860px] flex-col gap-4 bg-background p-4 text-foreground">
      <PlanDecisions which="asked" {...shared} />
      <PlanDecisions which="ai" {...shared} />
    </div>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Use the suggestion" }));
  expect(onDecide.mock.calls).toEqual([["0001", { kind: "agree" }]]);
  await userEvent.click(screen.getByRole("button", { name: "Explain this to me" }));
  await expect.element(screen.getByText(/one notebook on the shelf/)).toBeVisible();
});
