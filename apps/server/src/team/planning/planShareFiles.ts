// team-layer: what a team decision writes once its decider decides (planning slice 6): the
// decision file's status, pick, rule and votes, and the code rules rebuilt from every active plan
// decision. Pure; TeamPlanShared.ts reads and writes the files.
import { readFrontMatter } from "../../mcp/toolkits/team/memory.ts";
import { replaceCodeRules } from "../../mcp/toolkits/team/rulebook.ts";
import { mergeAgentsFile } from "./planAgentFiles.ts";
import { RULE_MARK } from "./planSave.ts";

export interface DecidedInput {
  readonly status: "active" | "proposed";
  readonly pick: string;
  readonly rule: string;
  /** "Adam: prefers PostgreSQL", one per member. */
  readonly votes: ReadonlyArray<string>;
  readonly decidedBy: string | null;
  /** The reasoning for the decided pick when it isn't the plan's own: a push-back's answer. */
  readonly why: string | null;
}

const VOTES_HEADING = "## Votes";
const HISTORY_HEADING = "## How we got here";

/** The text with `line` added at the end of "How we got here", made before the votes if missing. */
function withHistoryLine(text: string, line: string): string {
  const at = text.indexOf(`\n${HISTORY_HEADING}`);
  if (at >= 0) {
    const next = text.indexOf("\n## ", at + 1);
    const end = next >= 0 ? next : text.length;
    return `${text.slice(0, end).replace(/\s*$/u, "")}\n${line}\n${text.slice(end)}`;
  }
  const section = `${HISTORY_HEADING}\n\n${line}\n`;
  const votes = text.indexOf(`\n${VOTES_HEADING}`);
  return votes >= 0
    ? `${text.slice(0, votes).replace(/\s*$/u, "")}\n\n${section}${text.slice(votes)}`
    : `${text.replace(/\s*$/u, "")}\n\n${section}`;
}
const RULE_LINE = "Rule for agents:";

/** The decision file after the decider decided or reopened it; the history stays as it was. */
export function decidedDecisionFile(raw: string, input: DecidedInput): string {
  const normalizedRaw = raw.replaceAll("\r\n", "\n");
  const { fields, lists } = readFrontMatter(normalizedRaw);
  const options = (lists.get("options") ?? []).map((option) => option.trim());
  const normalizedPick = input.pick.replaceAll(",", ";").trim();
  const others = options.filter((option) => option !== input.pick && option !== normalizedPick);
  // A new pick's own reasoning replaces the old one, which moves to "How we got here".
  const pickedLine = /^Picked: (.*)$/mu.exec(normalizedRaw)?.[1] ?? "";
  const oldPick = pickedLine.replace(/\. Also looked at: .*$/u, "").replace(/\.$/u, "");
  const oldWhy = /^Picked: .*\n\n([^\n]+)/mu.exec(normalizedRaw)?.[1]?.trim() ?? "";
  const newWhy = input.why?.trim() ?? "";
  let source = normalizedRaw;
  if (newWhy !== "" && oldWhy !== "" && newWhy !== oldWhy && !oldWhy.startsWith(RULE_LINE)) {
    source = source.replace(
      /^(Picked: .*\n\n)[^\n]+/mu,
      (_match, head: string) => `${head}${newWhy}`,
    );
    source = withHistoryLine(source, `- **Before the team decided:** ${oldPick}. ${oldWhy}`);
  }
  const decidedByLine = `decided_by: ${input.decidedBy === null ? (fields.get("decided_by") ?? "") : `${input.decidedBy}, after the team's votes`}`;
  const nextPickedLine = `Picked: ${input.pick}.${others.length > 0 ? ` Also looked at: ${others.join(", ")}.` : ""}`;
  let text = source
    .replace(/^status:.*$/mu, () => `status: ${input.status}`)
    .replace(/^decided_by:.*$/mu, () => decidedByLine)
    .replace(/^Picked: .*$/mu, () => nextPickedLine);
  const ruleLine = input.rule.trim() ? `${RULE_LINE} ${input.rule.trim()}` : "";
  text = new RegExp(`^${RULE_LINE}.*$`, "mu").test(text)
    ? text.replace(new RegExp(`^${RULE_LINE}.*\\n?`, "mu"), () => (ruleLine ? `${ruleLine}\n` : ""))
    : ruleLine
      ? text.replace(
          /^(Picked: .*\n\n[^\n]+)$/mu,
          (_match, head: string) => `${head}\n\n${ruleLine}`,
        )
      : text;
  const votes = `${VOTES_HEADING}\n\n${input.votes.length === 0 ? "No votes." : input.votes.map((vote) => `- ${vote}`).join("\n")}`;
  const at = text.indexOf(`\n${VOTES_HEADING}`);
  if (at >= 0) {
    const next = text.indexOf("\n## ", at + 1);
    return `${text.slice(0, at)}\n${votes}\n${next >= 0 ? text.slice(next) : ""}`.replace(
      /\n{3,}/gu,
      "\n\n",
    );
  }
  return `${text.replace(/\s*$/u, "")}\n\n${votes}\n`;
}

/** The code rules of every active plan decision, as the rulebook and AGENTS.md list them. */
export function rulesFromDecisionFiles(
  files: ReadonlyArray<{ readonly fileName: string; readonly raw: string }>,
): ReadonlyArray<string> {
  return files.flatMap((file) => {
    const { fields, body } = readFrontMatter(file.raw);
    const number = /^(\d{4})/u.exec(file.fileName)?.[1];
    const rule = new RegExp(`^${RULE_LINE}\\s*(.+)$`, "mu").exec(body)?.[1]?.trim();
    if (fields.get("from") !== "plan" || fields.get("status") !== "active") return [];
    return number !== undefined && rule ? [`${rule} (plan decision ${number})`] : [];
  });
}

/** The rulebook and AGENTS.md with Elbo's plan rules replaced by `rules`; the rest untouched. */
export function withPlanRules(
  files: { readonly rulebook: string; readonly agents: string | null },
  rules: ReadonlyArray<string>,
) {
  return {
    rulebook: replaceCodeRules(files.rulebook, (item) => RULE_MARK.test(item), rules),
    agents: mergeAgentsFile(files.agents, rules),
  };
}
