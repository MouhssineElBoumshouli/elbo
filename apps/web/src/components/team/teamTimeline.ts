/**
 * team-layer: a chat's team cards among its timeline entries (team/V2_PORT_PLAN.md
 * D1). The cards come from the team feed, not the thread's history, so the
 * timeline gets them here, each where it stands in time.
 */
import type { TeamCardRow } from "@t3tools/client-runtime/work-log/team-cards";

import type { TimelineEntry } from "../../session-logic";

const filesOf = ({ card }: TeamCardRow) =>
  card.kind === "plan"
    ? card.plan.files.map((file) => file.path)
    : card.kind === "choice"
      ? card.card.files.map((file) => file.path)
      : [];

/** A plan card right before the warning about the same files says nothing the warning does not. */
const withoutRepeatedPlans = (cards: ReadonlyArray<TeamCardRow>) =>
  cards.filter((row, index) => {
    const next = cards[index + 1];
    if (row.card.kind !== "plan" || next?.card.kind !== "choice") return true;
    if (row.runId !== next.runId) return true;
    const warned = new Set(filesOf(next));
    return filesOf(row).some((path) => !warned.has(path));
  });

/** `entries` with each card before the first entry newer than it; the same array when there are none. */
export function withTeamCardEntries(
  entries: ReadonlyArray<TimelineEntry>,
  allCards: ReadonlyArray<TeamCardRow>,
): ReadonlyArray<TimelineEntry> {
  const cards = withoutRepeatedPlans(allCards);
  if (cards.length === 0) return entries;
  const merged: Array<TimelineEntry> = [];
  let next = 0;
  for (const entry of entries) {
    while (next < cards.length && cards[next]!.createdAt < entry.createdAt) {
      merged.push(cardEntry(cards[next]!));
      next += 1;
    }
    merged.push(entry);
  }
  for (; next < cards.length; next += 1) merged.push(cardEntry(cards[next]!));
  return merged;
}

const cardEntry = (card: TeamCardRow): TimelineEntry => ({
  id: `team-card:${card.id}`,
  kind: "team-card",
  createdAt: card.createdAt,
  runId: card.runId,
  teamCard: card,
});
