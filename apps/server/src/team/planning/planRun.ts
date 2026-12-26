// team-layer: the pure parts of a planning run in the app: who writes and who reviews, from the
// person's connected AIs; which step a turn is; and the finished plan as the plan page shows it.
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { isProviderAvailable, type ServerProvider } from "@t3tools/contracts/server";
import type {
  TeamPlanAgent,
  TeamPlanRunState,
  TeamPlanStartInput,
  TeamPlanSavePreview,
  TeamPlanStep,
  TeamPlanView,
} from "@t3tools/contracts/teamPlanning";

import { wordCount } from "./planLimits.ts";
import { DEFAULT_MODELS, REVIEW_DEFAULTS } from "./planProvider.ts";
import { renderPlan } from "./planRender.ts";
import type { PlanProvider } from "./planReview.ts";
import type { PlanSavePreview } from "./planSave.ts";
import type { PlanResult } from "./planSchemas.ts";

const DRIVERS: Record<string, PlanProvider> = { codex: "codex", claudeAgent: "claude" };
const NAMES: Record<PlanProvider, string> = { codex: "Codex", claude: "Claude" };

export interface PlanSeat {
  readonly provider: PlanProvider;
  readonly instanceId: ProviderInstanceId;
  readonly model: string;
  readonly effort: string;
  readonly agent: TeamPlanAgent;
}

const ready = (provider: ServerProvider) =>
  provider.driver in DRIVERS &&
  provider.enabled &&
  provider.installed &&
  isProviderAvailable(provider) &&
  provider.auth.status === "authenticated" &&
  provider.status !== "error" &&
  provider.status !== "disabled";

function seat(
  provider: ServerProvider,
  choice: { readonly model: string; readonly effort: string },
): PlanSeat {
  const kind = DRIVERS[provider.driver]!;
  const offered = provider.models.some((model) => model.slug === choice.model);
  const model = offered ? choice.model : (provider.models[0]?.slug ?? choice.model);
  return {
    provider: kind,
    instanceId: provider.instanceId,
    model,
    effort: choice.effort,
    agent: { driver: provider.driver, name: NAMES[kind], model },
  };
}

/**
 * Codex writes and Claude reviews when both are signed in (the eval's setup); with one, it does
 * both and reviews in a fresh session. Null when neither is ready.
 */
export function pickPlanSeats(providers: ReadonlyArray<ServerProvider>): {
  readonly writer: PlanSeat;
  readonly reviewer: PlanSeat;
  readonly sameProvider: boolean;
} | null {
  const usable = providers.filter(ready);
  const of = (kind: PlanProvider) => usable.find((provider) => DRIVERS[provider.driver] === kind);
  const writer = of("codex") ?? of("claude");
  if (writer === undefined) return null;
  const writerKind = DRIVERS[writer.driver]!;
  const other = of(writerKind === "codex" ? "claude" : "codex");
  const reviewer = other ?? writer;
  const reviewerKind = DRIVERS[reviewer.driver]!;
  return {
    writer: seat(writer, { model: DEFAULT_MODELS[writerKind], effort: "medium" }),
    reviewer: seat(reviewer, REVIEW_DEFAULTS[reviewerKind]),
    sameProvider: other === undefined,
  };
}

/** A new run, before its first turn. */
export const startedState = (
  runId: string,
  input: Pick<TeamPlanStartInput, "projectId" | "answers">,
  seats: NonNullable<ReturnType<typeof pickPlanSeats>>,
): TeamPlanRunState => ({
  runId,
  projectId: input.projectId,
  status: "running",
  step: "writing",
  round: 0,
  points: 0,
  writer: seats.writer.agent,
  reviewer: seats.reviewer.agent,
  sameProvider: seats.sameProvider,
  view: null,
  error: null,
  answering: null,
  version: 0,
  interrupted: null,
  answers: input.answers,
});

/** "write", "review:2", "fix:1", "shorten" as a step of the progress line. */
export function stepOf(step: string): { readonly step: TeamPlanStep; readonly round: number } {
  const [kind, round] = step.split(":");
  const number = Number(round ?? 0) || 0;
  if (kind === "design") return { step: "designing", round: 0 };
  if (kind === "review") return { step: "reviewing", round: number };
  if (kind === "fix") return { step: "fixing", round: number };
  if (kind === "shorten") return { step: "shortening", round: 0 };
  return { step: "writing", round: 0 };
}

export function planView(result: PlanResult): TeamPlanView {
  return {
    title: result.plan.title,
    size: result.size,
    body: result.plan.plan.trim(),
    doneWhen: result.plan.doneChecks,
    decisions: result.decisions.map((record) => ({
      number: record.number,
      ...record.decision,
      main: record.main,
      status: record.status,
      advice: record.advice,
      risk: record.risk,
      history: record.history,
    })),
    words: wordCount(renderPlan(result.plan, result.decisions)),
    scores: result.rounds.map((round) => round.score),
    changes: result.log.map((entry) => ({
      round: entry.round,
      severity: entry.severity,
      from: entry.from,
      point: entry.point,
      outcome: entry.outcome,
      reason: entry.reason,
    })),
    nits: result.rounds.flatMap((round) => round.problems).filter((p) => p.severity === "nit")
      .length,
  };
}

/** A state change; the version goes up so a client keeps the newest copy. */
export const changed =
  (change: (state: TeamPlanRunState) => Partial<TeamPlanRunState>) =>
  (state: TeamPlanRunState): TeamPlanRunState => ({
    ...state,
    ...change(state),
    version: state.version + 1,
  });

/** The save preview without file contents: the page shows paths, rules and tasks. */
export const savePreviewView = (
  folder: string,
  saved: boolean,
  preview: PlanSavePreview,
  share: TeamPlanSavePreview["share"] = null,
): TeamPlanSavePreview => ({
  folder,
  saved,
  share,
  files: preview.files.map(({ path, status, detail }) => ({ path, status, detail })),
  rules: { added: preview.rules.added, removed: preview.rules.removed },
  held: preview.rules.held,
  tasks: preview.tasks.map(({ action, title, owner, paths, note }) => ({
    action,
    title,
    owner,
    paths,
    note,
  })),
  kept: preview.kept,
});
