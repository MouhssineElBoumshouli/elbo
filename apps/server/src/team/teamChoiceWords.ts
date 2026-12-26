/**
 * What the agent is told about a warning card (fork-only, team/PREVENTION_PLAN.md section 3): the
 * choice made on it, the pause before one, and the end of a wait. Pure.
 *
 * @module teamChoiceWords
 */
import type { TeamChoice, TeamChoiceAnswer } from "@t3tools/contracts/teamChoice";
import type { TeamPlanFile } from "@t3tools/contracts/teamPlan";

const quoted = (paths: ReadonlyArray<string>) => paths.map((path) => `\`${path}\``).join(", ");

/** "Omar", "Sara and Omar", "another chat". */
export const holderWords = (files: ReadonlyArray<TeamPlanFile>) => {
  const names = [
    ...new Set(
      files.flatMap((file) =>
        file.holders.map((holder) => (holder.kind === "member" ? holder.name : "another chat")),
      ),
    ),
  ];
  return names.length <= 1
    ? (names[0] ?? "someone")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

/** Who a wait is for: "Omar", "Sara and Omar", or "the other chat". */
const waiteeWords = (files: ReadonlyArray<TeamPlanFile>) =>
  files.some((file) => file.holders.some((holder) => holder.kind === "member"))
    ? holderWords(
        files.map((file) => ({
          ...file,
          holders: file.holders.filter((holder) => holder.kind === "member"),
        })),
      )
    : "the other chat";

const itOrThem = (files: ReadonlyArray<unknown>) => (files.length === 1 ? "it" : "them");

/**
 * The turn that ends a wait. `copy`: "updated" when this chat's worktree was
 * updated with the base (`touched`: the commits it got change the files,
 * the holder's work merged), "unknown" when it was not touched.
 */
export const waitDoneInstruction = (
  files: ReadonlyArray<TeamPlanFile>,
  copy:
    | { readonly status: "updated"; readonly base: string; readonly touched: boolean }
    | { readonly status: "unknown" },
) => {
  const paths = quoted(files.map((file) => file.path));
  const who = waiteeWords(files);
  const it = itOrThem(files);
  if (copy.status === "updated" && !copy.touched) {
    return `Done waiting: ${who} let go of ${paths} without merging a change to ${it}. \`${copy.base}\` is now merged into your copy. Re-read ${it}, then continue the task. Call team_plan before editing.`;
  }
  const where =
    copy.status === "updated"
      ? ` \`${copy.base}\` is now merged into your copy, with their work.`
      : who === "the other chat"
        ? ""
        : " Their work may not be in your copy yet.";
  return `Done waiting: ${who} let go of ${paths}.${where} Re-read ${it}, then continue the task. Call team_plan before editing.`;
};

/** What a choice carries besides itself: a teammate's answer, or the branch built on. */
export interface ChoiceDetails {
  readonly answer?: TeamChoiceAnswer | undefined;
  readonly onTopOf?: { readonly name: string; readonly branch: string } | undefined;
}

const answerLine = (answer: TeamChoiceAnswer) =>
  answer.text === null ? "" : ` (${answer.by}: "${answer.text}")`;

/** What the agent is told: as the held call's answer, or as the user's next message. */
export const choiceInstruction = (
  choice: TeamChoice,
  files: ReadonlyArray<TeamPlanFile>,
  voice: "tool" | "message",
  edited = false,
  details: ChoiceDetails = {},
) => {
  const paths = quoted(files.map((file) => file.path));
  const who = holderWords(files);
  const it = itOrThem(files);
  if (choice === "wait") {
    const waitee = waiteeWords(files);
    return `User chose: wait for ${waitee}. Do not edit ${paths}. End your turn now; T3 starts your next turn when ${waitee} ${waitee.includes(" and ") ? "let" : "lets"} go of ${it}.`;
  }
  if (choice === "ask") {
    return `User chose: ask ${who} whether you may change ${paths}. The question is already sent, so do not ask it again. Do not edit ${it}. End your turn now; T3 starts your next turn with the answer or the user's choice.`;
  }
  if (choice === "buildOnTop" && details.onTopOf !== undefined) {
    const { name, branch } = details.onTopOf;
    const where = `${name}'s branch \`${branch}\` (not merged into the base yet) is now merged into your copy: their changes to ${paths} are in it`;
    return voice === "tool"
      ? `User chose: build on top of ${name}'s work. ${where.charAt(0).toUpperCase()}${where.slice(1)}. Read those changes before editing ${it}; you may edit ${it}. Mention these files in your team_handoff.`
      : `Build on top: ${where}. Read those changes before editing ${it}, then continue the task; you may edit ${it}. Mention these files in your team_handoff.`;
  }
  if (choice === "anotherWay" && edited) {
    return `Find another way: you changed ${paths} without planning it, and ${who} ${files.length === 1 ? "holds it" : "hold them"}. Undo only your own changes to ${it} (no team_plan needed for that; others may have changed ${it} too, so do not restore the whole file), then do the task without changing ${it}. Call team_plan with your new plan before other edits.`;
  }
  if (choice === "anotherWay") {
    return voice === "tool"
      ? `User chose: find another way. Do the task without changing ${paths}; your claims on them are released. Call team_plan again with your new plan before editing.`
      : `Find another way: do the task without changing ${paths} (your claims on them are released). Call team_plan again with your new plan before editing, then continue the task.`;
  }
  if (details.answer?.yes === true) {
    const agreed = `${details.answer.by} agreed that you change ${paths}${answerLine(details.answer)}`;
    return voice === "tool"
      ? `User asked, and ${agreed}. You may edit ${it}. Mention these files in your team_handoff.`
      : `${agreed}. You may edit ${it}; continue the task, and mention these files in your team_handoff.`;
  }
  return voice === "tool"
    ? `User chose: go anyway. You may edit ${paths}; ${who} will see that you went ahead. Mention these files in your team_handoff.`
    : `Go anyway: you may edit ${paths}; ${who} will see that you went ahead. Continue the task, and mention these files in your team_handoff.`;
};

/** For an edit or a plan that touches files the user chose to wait on. */
export const waitingInstruction = (files: ReadonlyArray<TeamPlanFile>) => {
  const waitee = waiteeWords(files);
  const it = itOrThem(files);
  return `The user chose to wait for ${waitee} on ${quoted(files.map((file) => file.path))}. Do not edit ${it}; end your turn. T3 starts your next turn when ${waitee} ${waitee.includes(" and ") ? "let" : "lets"} go of ${it}.`;
};

export const notYetInstruction = (files: ReadonlyArray<TeamPlanFile>) => {
  const paths = files.map((file) => file.path);
  return `Paused: ${quoted(paths)} ${paths.length === 1 ? "is" : "are"} held by ${holderWords(files)}, and the user has not chosen yet. Do not edit ${paths.length === 1 ? "it" : "them"}. End your turn now; the user's choice comes as the next message.`;
};

/** For a chat whose helper, or a helper whose sibling or main chat, already has the user's "Wait". */
export const familyWaitingInstruction = (files: ReadonlyArray<TeamPlanFile>) => {
  const waitee = waiteeWords(files);
  const it = itOrThem(files);
  return `The user already chose to wait for ${waitee} on ${quoted(files.map((file) => file.path))}, in another chat of this same task. Do not edit ${it}, and do not start another helper for ${it}; end your turn. T3 continues that chat when ${waitee} ${waitee.includes(" and ") ? "let" : "lets"} go of ${it}.`;
};

/**
 * Added when a helper has to pause. Its main chat only reads the helper's last message: told just
 * "blocked", it started another helper, which stopped on the same file.
 */
export const HELPER_PAUSED_LINE =
  "You are a helper of another chat. Say in your final message that you are paused, not failed: T3 continues this helper by itself, so the main chat must not start another helper for these files.";
