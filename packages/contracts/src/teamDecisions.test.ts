import { describe, expect, it } from "vite-plus/test";

import {
  teamDecisionActProblem,
  pushBackOutcome,
  teamDecisionState,
  teamDecisionsWaiting,
  teamDecisionsWaitingText,
} from "./teamDecisions.ts";
import type { TeamNote, TeamNoteAct } from "./teamNotes.ts";
import { TeamMemberId } from "./team.ts";

const at = (minute: number) => `2026-11-23T10:${String(minute).padStart(2, "0")}:00.000Z`;

const note = (
  acts: ReadonlyArray<[string, TeamNoteAct]>,
  noteId = "n1",
): Pick<TeamNote, "noteId" | "decision" | "acts"> => ({
  noteId,
  decision: {
    number: "0002",
    title: "Database",
    picked: "SQLite",
    options: ["SQLite", "PostgreSQL"],
    why: "One file.",
    rule: "Use SQLite through the ORM.",
    decider: "sara",
  },
  acts: acts.map(([by, act], index) => ({
    replyId: `r${index}`,
    by: TeamMemberId.make(by),
    act,
    createdAt: at(index),
  })),
});

const vote = (choice: "agree" | "prefer" | "against", option = "", reason = ""): TeamNoteAct => ({
  _tag: "vote",
  choice,
  option,
  reason,
});

describe("teamDecisionState", () => {
  it("counts each member's latest vote, and only the decider decides", () => {
    const state = teamDecisionState(
      note([
        ["adam", vote("against", "", "Too small")],
        ["adam", vote("prefer", "PostgreSQL")],
        ["yassine", vote("agree")],
        ["adam", { _tag: "decide", pick: "PostgreSQL", rule: "" }],
      ]),
    )!;
    expect(state.votes.map((v) => [v.by, v.choice, v.option])).toEqual([
      ["adam", "prefer", "PostgreSQL"],
      ["yassine", "agree", ""],
    ]);
    expect(state.status).toBe("proposed");
  });

  it("decides, reopens, and follows a handover", () => {
    const decided = teamDecisionState(
      note([["sara", { _tag: "decide", pick: "PostgreSQL", rule: "Use PostgreSQL only." }]]),
    )!;
    expect([decided.status, decided.pick, decided.rule, decided.decidedBy]).toEqual([
      "active",
      "PostgreSQL",
      "Use PostgreSQL only.",
      "sara",
    ]);
    const handed = teamDecisionState(
      note([
        ["sara", { _tag: "decide", pick: "SQLite", rule: "" }],
        ["sara", { _tag: "handover", to: "adam" }],
        ["sara", { _tag: "reopen" }],
        ["adam", { _tag: "reopen" }],
      ]),
    )!;
    expect([handed.decider, handed.status, handed.decidedBy]).toEqual(["adam", "proposed", null]);
  });

  it("lists what each member still owes", () => {
    const notes = [note([["adam", vote("agree")]], "n1"), note([], "n2")];
    expect(teamDecisionsWaiting(notes, "adam")).toEqual({ toVote: ["n2"], toDecide: [] });
    expect(teamDecisionsWaiting(notes, "sara")).toEqual({ toVote: [], toDecide: ["n1", "n2"] });
    expect(teamDecisionsWaitingText(teamDecisionsWaiting(notes, "adam"))).toBe(
      "1 decision needs your vote",
    );
    expect(teamDecisionsWaitingText({ toVote: [], toDecide: [] })).toBeNull();
  });

  it("lets only the decider decide, and votes only while it is open", () => {
    const open = note([]);
    expect(teamDecisionActProblem(open, "adam", { _tag: "decide", pick: "SQLite", rule: "" })).toBe(
      "Only sara decides this one.",
    );
    expect(teamDecisionActProblem(open, "adam", vote("prefer", "MongoDB"))).toBe(
      "Prefer one of the options the plan looked at.",
    );
    expect(teamDecisionActProblem(open, "sara", { _tag: "reopen" })).toBe("It is still open.");
    const decided = note([["sara", { _tag: "decide", pick: "SQLite", rule: "" }]]);
    expect(teamDecisionActProblem(decided, "adam", vote("agree"))).toBe(
      "This decision is already decided.",
    );
    expect(teamDecisionActProblem(decided, "sara", { _tag: "reopen" })).toBeNull();
  });
});

describe("pushBackOutcome", () => {
  it("reads as one sentence whether or not the new pick ends with a full stop", () => {
    expect(pushBackOutcome({ verdict: "change", pick: "Restart now." })).toBe(
      "changed it to Restart now",
    );
    expect(pushBackOutcome({ verdict: "defend", pick: "" })).toBe("defended it");
  });
});
