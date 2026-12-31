/**
 * Values both readers of the team state need the same way (fork-only). Pure.
 *
 * @module stateValues
 */
import { TeamMemberId } from "@t3tools/contracts/team";
import type { TeamLogin } from "@t3tools/contracts/teamState";

/** Milliseconds, or -Infinity for no time or one that does not parse, so it sorts oldest. */
export const timeOf = (iso: string | null) => {
  const time = iso === null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
};

export const memberIdOf = (login: TeamLogin | string) => TeamMemberId.make(login);
