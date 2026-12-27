import { TeamMemberId, type TeamTask } from "@t3tools/contracts/team";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { assert, describe, it } from "@effect/vitest";

import {
  boardColumns,
  boardHasPlan,
  nextToStart,
  tasksToCheck,
  waitsForFirstVersion,
} from "./teamBoard.ts";

const ME = TeamMemberId.make("me");
const SARA = TeamMemberId.make("sara");
const task = (title: string, fields: Partial<TeamTask> = {}) =>
  ({
    title,
    status: "todo",
    note: null,
    paths: [],
    ownerMemberId: null,
    thread: null,
    ...fields,
  }) as unknown as TeamTask;
const team = (fields: Partial<TeamFeedTeam>) =>
  ({ solo: false, me: ME, tasks: [], claims: [], ...fields }) as unknown as TeamFeedTeam;
const titles = (tasks: ReadonlyArray<TeamTask>) => tasks.map((found) => found.title);

describe("the task board", () => {
  it("puts each task in its column, finished ones last", () => {
    const columns = boardColumns(
      team({
        tasks: [task("A"), task("B", { status: "in_review" })],
        doneTasks: [task("C", { status: "done" })],
      }),
    );
    assert.deepEqual(
      columns.map((column) => [column.title, titles(column.tasks)]),
      [
        ["To do", ["A"]],
        ["Being done", []],
        ["To check", ["B"]],
        ["Done", ["C"]],
      ],
    );
  });

  it("asks to check teammates' finished work, not your own", () => {
    const tasks = [
      task("Mine", { status: "in_review", ownerMemberId: ME }),
      task("Sara's", { status: "in_review", ownerMemberId: SARA }),
    ];
    assert.deepEqual(titles(tasksToCheck(team({ tasks }))), ["Sara's"]);
    assert.deepEqual(titles(tasksToCheck(team({ tasks, solo: true }))), []);
  });

  it("knows a board that holds a plan's tasks", () => {
    const planned = task("Login", { note: "From the plan · Week 1 · 6 h" });
    assert.isTrue(boardHasPlan(team({ tasks: [planned] })));
    assert.isFalse(boardHasPlan(team({ tasks: [task("A", { note: "By hand" })] })));
  });

  it("holds the plan's code tasks until the first version runs", () => {
    const first = task("A list you can add to", {
      note: "From the plan · First version · Week 1\nYou should see: a list",
      paths: ["app"],
    });
    const login = task("Login", { note: "From the plan · Week 2", paths: ["app/users"] });
    const poster = task("Poster", { note: "From the plan · Week 2" });
    const byHand = task("Fix the logo", { paths: ["app/logo.svg"] });
    const board = team({ tasks: [first, login, poster, byHand] });
    assert.deepEqual(titles(board.tasks.filter((entry) => waitsForFirstVersion(board, entry))), [
      "Login",
    ]);
    assert.isFalse(waitsForFirstVersion(team({ tasks: [login] }), login));
  });

  it("points at one task: the first this person can start now", () => {
    const first = task("First version: a list", {
      note: "From the plan · First version · Step 1",
      paths: ["app"],
      ownerMemberId: SARA,
    });
    const login = task("Login", {
      note: "From the plan · Step 2",
      paths: ["app/users"],
      ownerMemberId: ME,
    });
    const poster = task("Poster", { note: "From the plan · Step 3", ownerMemberId: ME });
    const tasks = [first, login, poster];
    assert.strictEqual(nextToStart(team({ tasks }))?.title, "Poster");
    assert.strictEqual(nextToStart(team({ tasks, solo: true }))?.title, first.title);
    assert.isUndefined(nextToStart(team({ tasks: [task("Done", { status: "done" })] })));
  });
});
