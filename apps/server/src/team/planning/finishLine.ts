// team-layer: the finish line (team/FINISH_LINE.md, Part D). `.team/later.md` keeps ideas for after
// this version, so nobody builds them now; a "Shipped" line in `.team/plan.md` records that the
// version went out, and can be taken back.
import { TEAM_DIRECTORY_NAME } from "@t3tools/contracts/team";

export const LATER_FILE = `${TEAM_DIRECTORY_NAME}/later.md`;

const LATER_HEADER = `# Later

Ideas for after this version. Nobody builds these now; "Plan the next part" picks from them.
`;

const IDEA_LINE = /^- (?:\d{4}-\d{2}-\d{2}: )?(.+)$/u;

/** The saved ideas, oldest first. */
export function laterIdeas(text: string | null): ReadonlyArray<string> {
  if (text === null) return [];
  return text
    .replaceAll("\r\n", "\n")
    .split("\n")
    .flatMap((line) => {
      const idea = IDEA_LINE.exec(line.trim())?.[1]?.trim();
      return idea ? [idea] : [];
    });
}

/** later.md with one more idea; an idea already on the list is not added twice. */
export function withLaterIdea(text: string | null, idea: string, date: string): string {
  const clean = idea.replace(/\s+/gu, " ").trim();
  const base = text ?? LATER_HEADER;
  if (clean === "") return base;
  const known = laterIdeas(text).some((saved) => saved.toLowerCase() === clean.toLowerCase());
  if (known) return base;
  return `${base.replace(/\s*$/u, "")}\n${text === null ? "\n" : ""}- ${date}: ${clean}\n`;
}

const SHIPPED_LINE = /^Shipped: (\d{4}-\d{2}-\d{2})$/mu;

/** The date the version shipped, from plan.md; null when it has not. */
export function shippedOn(planText: string | null): string | null {
  return planText === null
    ? null
    : (SHIPPED_LINE.exec(planText.replaceAll("\r\n", "\n"))?.[1] ?? null);
}

/** plan.md with the "Shipped" line set (after the title) or removed. */
export function withShipped(planText: string, date: string | null): string {
  const normalized = planText.replaceAll("\r\n", "\n");
  const without = normalized.replace(/^Shipped: .*\n\n?/mu, "");
  if (date === null) return without;
  const title = /^# .*\n\n?/u.exec(without)?.[0] ?? "";
  return `${title}Shipped: ${date}\n\n${without.slice(title.length)}`;
}

/** How many of the plan's tasks are done; tasks a person or agent added on the side don't count. */
export function planTaskProgress(
  tasks: ReadonlyArray<{ readonly note: string | null; readonly status: string }>,
  planNote: string,
) {
  const fromPlan = tasks.filter((task) => task.note?.startsWith(planNote) === true);
  return {
    total: fromPlan.length,
    done: fromPlan.filter((task) => task.status === "done").length,
  };
}
