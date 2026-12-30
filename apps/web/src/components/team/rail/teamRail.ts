// team-layer: the left rail's logic (team/WINDOWS_RELEASE_PLAN.md section 6): which entry is
// current, and when Setup carries its "needs you" dot.
import { teamNoteLists, teamQuestionsForMe } from "@t3tools/client-runtime/state/teamNotes";
import { teamDecisionsWaiting, teamDecisionsWaitingText } from "@t3tools/contracts/teamDecisions";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import type { TeamSetupRow } from "@t3tools/shared/teamSetupRows";

export type TeamRailEntry = "chats" | "team" | "setup" | "settings";

export const TEAM_SETUP_PATH = "/settings/setup";

export function teamRailActive(pathname: string): TeamRailEntry {
  if (pathname === TEAM_SETUP_PATH) return "setup";
  if (pathname === "/settings" || pathname.startsWith("/settings/")) return "settings";
  if (pathname === "/team") return "team";
  return "chats";
}

/** Rows that wait for the person; "off" agents and "good to know" rows do not. */
export function teamSetupNeedsYou(rows: ReadonlyArray<Pick<TeamSetupRow, "state">>): number {
  return rows.filter((row) => row.state === "needsAction").length;
}

export function teamSetupNeedsText(rows: ReadonlyArray<Pick<TeamSetupRow, "state">>) {
  const count = teamSetupNeedsYou(rows);
  if (count === 0) return undefined;
  return count === 1 ? "1 thing needs you" : `${count} things need you`;
}

/** What waits for this person on the Team page, or null: decisions, questions, then new notes. */
export function teamWaitingText(team: TeamFeedTeam): string | null {
  if (team.me === null) return null;
  const decisions = teamDecisionsWaitingText(teamDecisionsWaiting(team.notes ?? [], team.me));
  const questions = teamQuestionsForMe(team);
  const asked = new Set(questions.map((note) => note.noteId));
  const notes = teamNoteLists(team).unseen.filter((note) => !asked.has(note.noteId));
  const count = (number: number, what: string) =>
    number === 0 ? null : `${number} ${what}${number === 1 ? "" : "s"} for you`;
  const parts = [decisions, count(questions.length, "question"), count(notes.length, "new note")];
  return parts.filter((part) => part !== null).join(", ") || null;
}
