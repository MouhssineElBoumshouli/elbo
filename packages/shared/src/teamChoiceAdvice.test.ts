import { describe, expect, it } from "vite-plus/test";

import { TEAM_LONG_IDLE_MS, teamChoiceAdvice, teamChoiceLines } from "./teamChoiceAdvice.ts";

const NOW = Date.parse("2026-12-10T12:00:00Z");
const HOUR = 60 * 60_000;

describe("teamChoiceAdvice", () => {
  it("recommends Wait while the other chat is working, however old its last turn", () => {
    expect(teamChoiceAdvice([{ working: true, lastActiveAt: NOW - 9 * HOUR }], NOW)).toEqual({
      choice: "wait",
    });
  });

  it("recommends Wait when it was active recently, or when nothing is known", () => {
    expect(teamChoiceAdvice([{ working: false, lastActiveAt: NOW - HOUR }], NOW).choice).toBe(
      "wait",
    );
    expect(teamChoiceAdvice([{ working: false, lastActiveAt: null }], NOW).choice).toBe("wait");
    expect(teamChoiceAdvice([], NOW).choice).toBe("wait");
  });

  it("recommends Go anyway only once every holder has been idle a long time, and says how long", () => {
    const idle = teamChoiceAdvice(
      [
        { working: false, lastActiveAt: NOW - 30 * HOUR },
        { working: false, lastActiveAt: NOW - 3 * HOUR },
      ],
      NOW,
    );
    expect(idle).toEqual({ choice: "goAnyway", idleMs: 3 * HOUR });
    expect(teamChoiceLines(idle, "Sara").goAnyway).toBe(
      "Both edit the same files; you may need to fix clashes later. Sara has been idle for 3 hours.",
    );
    expect(
      teamChoiceAdvice(
        [
          { working: false, lastActiveAt: NOW - 30 * HOUR },
          { working: false, lastActiveAt: NOW - TEAM_LONG_IDLE_MS + 1 },
        ],
        NOW,
      ).choice,
    ).toBe("wait");
  });

  it("names days once it is two days or more", () => {
    const lines = teamChoiceLines({ choice: "goAnyway", idleMs: 50 * HOUR });
    expect(lines.goAnyway).toContain("for 2 days.");
    expect(teamChoiceLines({ choice: "wait" }).goAnyway).toBe(
      "Both edit the same files; you may need to fix clashes later.",
    );
  });
});
