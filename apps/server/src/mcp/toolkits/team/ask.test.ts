import { TeamId, type TeamMember, TeamMemberId } from "@t3tools/contracts/team";
import { TEAM_NOTE_LIMITS } from "@t3tools/contracts/teamNotes";
import { expect, it } from "vite-plus/test";

import { checkQuestion, matchTeammate, questionChatTitle } from "./ask.ts";

const member = (login: string, displayName: string): TeamMember => ({
  memberId: TeamMemberId.make(login),
  teamId: TeamId.make("team-1"),
  displayName,
  role: "member",
  lastSeenAt: "2026-12-01T00:00:00.000Z",
});

const ME = TeamMemberId.make("mouhssine");
const members = [
  member("mouhssine", "Mouhssine"),
  member("sara-dev", "Sara Ali"),
  member("sam", "Sam"),
  member("samuel", "Sam Jones"),
];

const picked = (to: string) => {
  const result = matchTeammate(to, members, ME);
  return "member" in result ? result.member.memberId : result.refused;
};

it("finds a teammate by login or name, in any case, with or without @", () => {
  expect(picked("sara-dev")).toBe("sara-dev");
  expect(picked("@Sara Ali")).toBe("sara-dev");
  expect(picked("  @SARA  ali ")).toBe("sara-dev");
  expect(picked("@sara")).toBe("sara-dev");
  // An exact name wins over a first word another teammate shares.
  expect(picked("Sam")).toBe("sam");
});

it("refuses nobody, several, or the user, naming the teammates", () => {
  expect(picked("@Lea")).toBe('No teammate called "@Lea". Teammates: Sara Ali, Sam, Sam Jones.');
  expect(picked("@mouhssine")).toContain("That is the user themself");
  expect(picked("@")).toContain("Name the teammate to ask.");
  const twins = [members[0]!, member("alex1", "Alex"), member("alex2", "Alex")];
  const result = matchTeammate("alex", twins, ME);
  expect("refused" in result && result.refused).toBe(
    '"alex" could be Alex (alex1) or Alex (alex2). Ask the user which one, then pass their login.',
  );
  expect(matchTeammate("Sara", [members[0]!], ME)).toEqual({
    refused: 'No teammate called "Sara". This team has no other members yet.',
  });
});

it("takes a question up to the note limit", () => {
  expect(checkQuestion("  Which port?  ")).toEqual({ question: "Which port?" });
  expect(checkQuestion("   ")).toEqual({ refused: "Write the question to ask." });
  expect(checkQuestion("x".repeat(TEAM_NOTE_LIMITS.text))).toHaveProperty("question");
  expect(checkQuestion("x".repeat(TEAM_NOTE_LIMITS.text + 1))).toHaveProperty("refused");
});

it("keeps the chat title to one short line", () => {
  expect(questionChatTitle(" Fix\nlogin ")).toBe("Fix login");
  expect(questionChatTitle("")).toBe("Untitled chat");
  const long = questionChatTitle("word ".repeat(60));
  expect(long.length).toBeLessThanOrEqual(120);
  expect(long.endsWith("…")).toBe(true);
});
