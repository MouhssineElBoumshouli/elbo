/**
 * A shared plan decision's state from its note's acts (planning slice 6, fork-only): each
 * member's latest vote counts, and only the current decider's "decide", "reopen" and "handover"
 * count. Clients and the server fold the same acts the same way.
 */
import type { TeamNote, TeamNoteAct } from "./teamNotes.ts";

type Vote = Extract<TeamNoteAct, { readonly _tag: "vote" }>;
type PushBack = Extract<TeamNoteAct, { readonly _tag: "pushBack" }>;

export interface TeamDecisionState {
  readonly status: "proposed" | "active";
  readonly pick: string;
  readonly rule: string;
  readonly decider: string;
  readonly decidedBy: string | null;
  /** The latest vote of each member. */
  readonly votes: ReadonlyArray<Vote & { readonly by: string }>;
  readonly pushBacks: ReadonlyArray<PushBack & { readonly by: string }>;
}

export function teamDecisionState(
  note: Pick<TeamNote, "decision" | "acts">,
): TeamDecisionState | null {
  if (note.decision === null) return null;
  const votes = new Map<string, Vote & { readonly by: string }>();
  const pushBacks: Array<PushBack & { readonly by: string }> = [];
  let status: TeamDecisionState["status"] = "proposed";
  let pick = note.decision.picked;
  let rule = note.decision.rule;
  let decider = note.decision.decider;
  let decidedBy: string | null = null;
  for (const { by, act } of note.acts) {
    switch (act._tag) {
      case "vote":
        // A changed vote moves to the end, like a new one.
        votes.delete(by);
        votes.set(by, { ...act, by });
        break;
      case "pushBack":
        pushBacks.push({ ...act, by });
        break;
      case "handover":
        if (by === decider) decider = act.to;
        break;
      case "decide":
        if (by === decider) {
          status = "active";
          pick = act.pick;
          rule = act.rule;
          decidedBy = by;
        }
        break;
      case "reopen":
        if (by === decider) {
          status = "proposed";
          decidedBy = null;
        }
        break;
    }
  }
  return { status, pick, rule, decider, decidedBy, votes: [...votes.values()], pushBacks };
}

/** What a member still owes on shared decisions: votes, and, as decider, decisions. */
export function teamDecisionsWaiting(
  notes: ReadonlyArray<Pick<TeamNote, "noteId" | "decision" | "acts">>,
  memberId: string,
): { readonly toVote: ReadonlyArray<string>; readonly toDecide: ReadonlyArray<string> } {
  const toVote: string[] = [];
  const toDecide: string[] = [];
  for (const note of notes) {
    const state = teamDecisionState(note);
    if (state === null || state.status !== "proposed") continue;
    if (state.decider === memberId) toDecide.push(note.noteId);
    else if (!state.votes.some((vote) => vote.by === memberId)) toVote.push(note.noteId);
  }
  return { toVote, toDecide };
}

/** Why this member can't do this act now; null when they can. */
export function teamDecisionActProblem(
  note: Pick<TeamNote, "decision" | "acts">,
  memberId: string,
  act: TeamNoteAct,
): string | null {
  const state = teamDecisionState(note);
  if (state === null || note.decision === null) return "This note is not a plan decision.";
  switch (act._tag) {
    case "vote":
      if (state.status !== "proposed") return "This decision is already decided.";
      if (act.choice === "prefer" && !note.decision.options.includes(act.option)) {
        return "Prefer one of the options the plan looked at.";
      }
      return null;
    case "pushBack":
      return state.status === "proposed" ? null : "This decision is already decided.";
    case "decide":
    case "reopen":
    case "handover":
      if (state.decider !== memberId) return `Only ${state.decider} decides this one.`;
      if (act._tag === "reopen") return state.status === "active" ? null : "It is still open.";
      if (act._tag === "handover") return act.to === memberId ? "You already decide it." : null;
      return state.status === "proposed" ? null : "Reopen it first.";
  }
}

/** "2 decisions need your vote; 1 needs your decision", or null when nothing waits. */
export function teamDecisionsWaitingText(
  waiting: ReturnType<typeof teamDecisionsWaiting>,
): string | null {
  const parts = [
    ...(waiting.toVote.length > 0
      ? [
          `${waiting.toVote.length} ${waiting.toVote.length === 1 ? "decision needs" : "decisions need"} your vote`,
        ]
      : []),
    ...(waiting.toDecide.length > 0
      ? [
          `${waiting.toDecide.length} ${waiting.toDecide.length === 1 ? "needs" : "need"} your decision`,
        ]
      : []),
  ];
  return parts.length === 0 ? null : parts.join("; ");
}

/** "changed it to Restart now" or "defended it": what the plan's writer did with a push-back. */
export const pushBackOutcome = (pushBack: Pick<PushBack, "verdict" | "pick">) =>
  pushBack.verdict === "change"
    ? `changed it to ${pushBack.pick.replace(/[.!?]+$/u, "")}`
    : "defended it";
