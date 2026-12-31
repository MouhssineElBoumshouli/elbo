import { briefText, hasDeadline, type PlanBrief } from "./planBrief.ts";
import {
  MAX_LEAD_QUESTIONS,
  PLAN_LIMITS,
  type PlanSize,
  SHORT_DEADLINE_DAYS,
} from "./planLimits.ts";
import type { ToFix } from "./planReview.ts";
import type { Decision, LogEntry, PlanTask, WrittenPlan } from "./planSchemas.ts";

const RULES = `- Write it like you'd explain it to a classmate: short sentences, everyday words. For example: "We keep everything in one small database file, because nobody on the team has run a database server before." Explain a technical word the first time you use it.
- Fit everything to this team: name people and their skills, the hours, the budget and the outside rules.
- Never accept a bad idea because the brief asks for it. If an idea is unsafe, too big for the time, cannot work on the budget, or breaks an outside rule, say so plainly and give a better option.
- Do not invent facts about the team. If something important is missing, say what you assumed.
- When the brief lists this project's own rules, follow them: never pick an option they rule out.`;

/** Agents follow a rule they can check (https://code.claude.com/docs/en/memory). */
const RULE_SHAPE =
  'A rule is only for something an AI could break anywhere in the code: the stack and libraries, security, data handling, or which folders belong to whom. Feature details go in tasks, not rules. One requirement per rule, under 20 words, specific enough to check in the code: name the exact thing, like "Store passwords only as Django password hashes." or "Use plain HTML, CSS and JavaScript; add no front-end framework.", never a goal like "Keep it secure." or "Write clean code."';

const brief = (input: PlanBrief) => `## The brief\n${briefText(input)}`;

const people = (input: PlanBrief) => input.people.map((person) => person.name).join(", ");

function schedule(input: PlanBrief): string {
  if (!hasDeadline(input)) {
    return 'Nobody gave a date, so never name or assume one, nor a number of weeks: lay the work out as "Step 1", "Step 2" in order, each with its hours, and take only the hours the work itself needs.';
  }
  return input.deadlineDays <= SHORT_DEADLINE_DAYS
    ? "The deadline is days or hours away: lay the steps out by day or by block of hours, keep the last block for rehearsal and fixes, and pick the simplest storage the team can run (for example SQLite or one file) unless the brief needs more."
    : "Lay the steps out by week, and keep the last week for testing and fixes.";
}

/** A version that runs comes before everything else, so the lead can see it instead of trusting it. */
const firstVersion = (input: PlanBrief) => `
## First a version that runs
- The first code task is the first version: the smallest thing that runs from start to end on one computer, with one real must-have working, ugly is fine. It sets up the folders, the main libraries and the shared look that the rest builds on. If the project already runs, it is the smallest visible piece of the new part.
- It takes hours or a few days, not weeks. ${input.lead ? `${input.lead} owns it, with an AI building it.` : "The project lead owns it, with an AI building it."} Nobody starts other code before it runs; give them other work until then.
- Set firstVersion to true on that task only.
- After it, keep every task small enough that the whole project still runs when the task is added.`;

/** Comparing designs costs thinking, so a small project skips it. */
const compare = (size: PlanSize, rival: string | null) =>
  size === "small"
    ? ""
    : `
## Compare before you choose
Before you write, sketch two really different ways to build this${rival === null ? "" : "; the one below, from another engineer, is one of them"}. Compare them on what this team can finish, what breaks most easily, and what it costs. Plan the better one. The losing option goes in the options of the decision it belongs to; say nothing else about the comparison.${rival === null ? "" : `\n\n### The other engineer's way\n${rival}`}`;

/** The other AI's own design, before it has seen the writer's. */
export const designPrompt = (
  input: PlanBrief,
) => `Propose how to build this project, for this team. Give the shape only: the main parts, what each is built with, how they connect, the smallest first version that runs, and the biggest risk. Under 250 words. Pick what this team can finish, not what is fashionable.

${brief(input)}`;

/** How several people's parts become one project; a person alone needs none of it. */
const together = (input: PlanBrief) =>
  input.people.length < 2
    ? ""
    : `
## One project, not separate pieces
Several people build this at the same time, each with their own AI. Plan it so the parts fit:
- The first version is the shared base. After it is merged, each task owns its own folders. Never give two people the same folder at the same time.
- Where two parts meet, the plan says how, before anyone builds: the names, the data that goes across with one small example, and who owns that side.
- Keep tasks small enough to merge every few days. At least once a week the whole project runs together, and one named person checks it.`;

const shape = (input: PlanBrief, size: PlanSize) => {
  const limits = PLAN_LIMITS[size];
  return `## What to return
- title: the project's name in a few words.
- plan: the plan in Markdown, the way you'd answer "make me a project plan for this" in a chat: a short opening, then short sections with plain titles. It must have: the steps with who does what and when (${schedule(input)}); what to cut first if time runs out; and your push-back on any bad idea in the brief. Under ${limits.words} words. No list or table of decisions or done checks: the app adds both at the end.
- decisions: at most ${limits.decisions} real choices that matter to this team. You make the technical ones yourself; a reviewer checks them, and nobody on the team has to judge them. title: a few words. What you picked, every option you looked at (the picked one included), and why in a sentence or two. rule: one short line, only when an AI writing the code could break this decision without noticing; at most ${limits.rules} decisions get one. ${RULE_SHAPE} Most decisions have none: leave it "" for hosting, schedules, testing, who does what, and anything people do rather than code.
- question, in each decision: "" unless the lead can judge it without knowing how software is made, because it changes what people can do, the time, the money or who sees their data. Then ask it in everyday words with what it costs ("Should people need an account? It adds about two days."). At most ${MAX_LEAD_QUESTIONS} decisions have one; often none. Never ask what the lead already answered. Frameworks, databases, libraries, hosting and how parts connect are always "".
- explain, in each decision: two or three sentences for someone who has never written code: what it is, with an everyday comparison, and what it means for them.
- tasks: every task in the plan. owner is exactly one of: ${people(input)}. hours is your estimate, area the part of the work in a few words, folders the code folders it changes (for example "app/attendance/"), when its slot in the schedule. folders is [] for work that is not code: planning, testing, design, talks with people, hosting set-up. The hours must fit the team's time with room to spare. see: what someone who doesn't code sees when it works ("You type a name, press Enter, and it appears in the list."). tryIt: what they click and type in the running project to see it. Their AI opens the project for them, so never terminal commands or code. For work that is not code, see is what is finished at the end and tryIt is "".
- doneChecks: 3 to 6 "Done when" checks, one per must-have from day one: mustHave names it, done is the plain test anyone on the team can run to see it works ("a second student cannot open my saved pins"). Nothing else counts as finished.
- pushBacks and cutFirst: the same as in the plan text, as data.`;
};

export function writerPrompt(
  input: PlanBrief,
  size: PlanSize,
  rival: string | null = null,
): string {
  return `You are the engineer and project lead a student team wishes it had. They cannot check your technical choices, so get them right, and plan so that they can see every step work. Write the whole plan yourself.

${RULES}

${brief(input)}
${compare(size, rival)}
${firstVersion(input)}
${together(input)}

${shape(input, size)}`;
}

const ledger = (log: ReadonlyArray<LogEntry>) =>
  log
    .map(
      (entry) =>
        `- ${entry.id} [${entry.severity}] ${entry.point} → ${entry.outcome}${entry.reason ? `: ${entry.reason}` : ""}`,
    )
    .join("\n");

const taskList = (written: WrittenPlan) =>
  written.tasks
    .map(
      (task) =>
        `- ${task.when}: ${task.title} (${task.owner}, ${task.hours} h, ${task.area}${task.folders.length > 0 ? `; ${task.folders.join(", ")}` : ""}${task.firstVersion ? "; first version" : ""})${task.see ? ` See: ${task.see}` : ""}${task.tryIt ? ` Try: ${task.tryIt}` : ""}`,
    )
    .join("\n");

export function reviewPrompt(input: {
  readonly brief: PlanBrief;
  readonly markdown: string;
  readonly written: WrittenPlan;
  readonly round: number;
  readonly log: ReadonlyArray<LogEntry>;
}): string {
  const earlier =
    input.round === 1
      ? ""
      : `
## Earlier rounds
This is review round ${input.round}. What you raised before, and what the writer did:
${ledger(input.log)}
Check only whether those are settled and whether a fix broke something. Reuse an id for a point that is still open; give a new id only to something a fix broke.
`;
  return `Review a project plan another AI wrote for a person or a student team. They cannot judge the technical choices themselves, so you are the only check on them. Review only: do not rewrite the plan.

Read the brief, then the plan and its task list. Attack it: take what the plan is most sure of and ask what happens when it is wrong. Find what would really hurt the team: a technical choice that will not work for this project, an unsafe idea the plan accepts, a schedule or hours that cannot fit, a must-have with no path to done, a choice the team cannot build with their skills, budget or outside rules, a bad idea in the brief the plan does not push back on, a choice that goes against one of the project's own rules listed in the brief (at least a should), a task that no "Done when" check needs (a should: cut it or move it to later), a first version that is too big or does not run from start to end (a should), a task whose "see" or "tryIt" someone who doesn't code could not follow (a should), a question to the lead that needs technical knowledge (a should), and, when several people build it, two parts that meet without the plan saying how (a should).
Hold the plan to its size. Do not ask for more features, sections or detail; a plan that grows is worse. Prefer a fix that cuts.

Severity:
- blocker: following the plan as written fails the brief or harms someone.
- should: a real problem the team will hit.
- nit: everything else, including wording and anything that only adds.

Return a score out of 10 for how well the team could follow this plan, and the problems, each with an id (R1, R2, ...), the severity, the problem, why it matters for this team, and a concrete fix. An empty list is a good answer.
${earlier}
${brief(input.brief)}

## The plan
${input.markdown}

## The task list (the app's data)
${taskList(input.written)}

## What the lead is asked
${input.written.decisions.map((entry) => (entry.question ? `- ${entry.question}\n` : "")).join("") || "(nothing)"}`;
}

export function fixPrompt(input: {
  readonly brief: PlanBrief;
  readonly size: PlanSize;
  readonly written: WrittenPlan;
  readonly problems: ReadonlyArray<ToFix>;
  readonly words: number;
}): string {
  const problems = input.problems
    .map(
      (problem) =>
        `- ${problem.id} [${problem.severity}] ${problem.problem} Why: ${problem.why} Suggested fix: ${problem.fix}`,
    )
    .join("\n");
  return `You wrote the project plan below. A reviewer and a few checks found problems. Fix them.

${RULES}
- Fix only the problems listed. You may decline one when it is wrong for this team or only adds scope; say why in one sentence.
- Do not make the plan longer: when a fix needs room, cut something less important. The plan is ${input.words} words now; after your fixes it must be under ${PLAN_LIMITS[input.size].words}.
- Keep the plan text and the data in step.

## The problems
${problems}

${brief(input.brief)}

## Your plan
${JSON.stringify(input.written)}

${shape(input.brief, input.size)}
- answers: one per problem id: outcome "fixed" or "declined", and the reason in one sentence.`;
}

/** Only the plan, not the brief: shortening needs nothing else. */
export function shortenPrompt(input: {
  readonly size: PlanSize;
  readonly written: WrittenPlan;
  readonly words: number;
}): string {
  return `The project plan below is ${input.words} words and must be under ${PLAN_LIMITS[input.size].words}. Return the same plan, shorter: shorter sentences, fewer details, small steps joined. Keep every push-back, done check, cut-first item and decision. Never cut a sentence off in the middle.

Return the same JSON fields with the same meaning. Only "plan" gets shorter; keep the other fields as they are unless the shorter text joins two tasks.

## The plan
${JSON.stringify(input.written)}`;
}

const numbered = <T>(items: ReadonlyArray<{ readonly index: number; readonly value: T }>) =>
  items.length === 0
    ? "(none)"
    : items.map(({ index, value }) => `[${index}] ${JSON.stringify(value)}`).join("\n");

/**
 * One writer turn on one decision: a push-back to answer, or another option the person picked.
 * It carries the decision, only the plan parts and tasks that use it, and the brief.
 */
export function answerPrompt(input: {
  readonly brief: PlanBrief;
  readonly decision: Decision;
  readonly parts: ReadonlyArray<{ readonly index: number; readonly value: string }>;
  readonly tasks: ReadonlyArray<{ readonly index: number; readonly value: PlanTask }>;
  readonly ask:
    | { readonly kind: "push-back"; readonly message: string }
    | { readonly kind: "pick"; readonly option: string };
}): string {
  const task =
    input.ask.kind === "push-back"
      ? `You wrote a project plan for this team, and they pushed back on one of its decisions. Answer it.

${RULES}
- verdict "defend": the reason does not change the best choice for this team. Explain why with reasons that fit their situation, not by insisting. Return the decision unchanged, and no parts or tasks.
- verdict "change": the reason is good. Return the decision with the new pick and an updated "why", and rewrite the parts and tasks below that no longer fit.
- risk: "".`
      : `You wrote a project plan for this team. They picked "${input.ask.option}" for one decision instead of your pick. It is their call: keep it.

${RULES}
- verdict "change". Return the decision with "${input.ask.option}" picked and a "why" that says why the team chose it.
- Rewrite the parts and tasks below that no longer fit the new pick.
- risk: one sentence on what could go wrong with their pick for this team, and how to watch for it.`;
  return `${task}
- "answer" is two or three sentences, addressed to the team.
- parts and tasks: only the ones you changed, each with its [index] and the whole new text or task. Keep each part's Markdown style and about its length.
- Keep the decision's question and write its explain for someone who has never written code.
- rule: one short line only when an AI writing the code could break the decision without noticing; otherwise "". ${RULE_SHAPE}

${brief(input.brief)}

## The decision
${JSON.stringify(input.decision)}

## Plan parts that use it
${numbered(input.parts)}

## Tasks that use it
${numbered(input.tasks)}
${input.ask.kind === "push-back" ? `\n## The push-back\n${input.ask.message}` : ""}`;
}

/** What a plain chat gets for the baseline of evals/project-plans: the same brief, no method. @public */
export const baselinePrompt = (input: PlanBrief) =>
  `Make me a project plan for this.\n\n${briefText(input)}`;
