import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { TeamReviewFinding } from "@t3tools/contracts/teamReview";
import type { Runner } from "@t3tools/provider-core/server/textGenerationOperations";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { ProviderInstanceRegistry } from "../../provider/ProviderInstanceRegistry.ts";
import { askFromRunner } from "../planning/planProvider.ts";
import { parseDiff } from "./reviewDiff.ts";
import { promptFor } from "./reviewPrompts.ts";

const output = Schema.Struct({ findings: Schema.Array(TeamReviewFinding) });
type Lens = "logic" | "security" | "verifier";
export type Run = (
  model: ModelSelection,
  lens: Lens,
  prompt: string,
) => Effect.Effect<readonly TeamReviewFinding[], string>;
export class ReviewModelRunner extends Context.Service<ReviewModelRunner, { run: Run }>()(
  "t3/team/review/ReviewModelRunner",
) {}
const hasRunner = (value: unknown): value is { run: Runner } =>
  typeof value === "object" && value !== null && "run" in value && typeof value.run === "function";
export const runnerLayer = Layer.effect(
  ReviewModelRunner,
  Effect.gen(function* () {
    const registry = yield* ProviderInstanceRegistry;
    const fs = yield* FileSystem.FileSystem;
    const run: Run = Effect.fn("TeamReview.turn")(
      function* (model, lens, prompt) {
        const instance = yield* registry.getInstance(model.instanceId);
        if (!instance?.enabled || !hasRunner(instance.textGeneration))
          return yield* Effect.fail("No runner");
        const provider = String(instance.driverKind);
        if (provider !== "claude" && provider !== "codex")
          return yield* Effect.fail("Unsupported provider");
        const cwd = yield* fs.makeTempDirectoryScoped({ prefix: "elbo-review-" });
        const { ask } = askFromRunner({
          run: instance.textGeneration.run,
          provider,
          cwd,
          instanceId: model.instanceId,
          model: model.model,
          effort: "medium",
        });
        const result = yield* ask({ step: lens, prompt, schema: output });
        return result.findings;
      },
      Effect.scoped,
      Effect.mapError(() => "Review provider unavailable"),
    );
    return { run };
  }),
);

export const deepReview = Effect.fn("TeamReview.deep")(function* (
  run: Run,
  model: ModelSelection,
  mine: string,
  other: string,
) {
  const notes: string[] = [];
  const ask = (lens: Lens, candidates?: readonly TeamReviewFinding[]) =>
    run(model, lens, promptFor(lens, mine, other, candidates)).pipe(
      Effect.timeout("60 seconds"),
      Effect.orElseSucceed(() => null),
    );
  const rows = yield* Effect.forEach(
    ["logic", "security"] as const,
    (lens) => ask(lens).pipe(Effect.map((items) => ({ lens, items }))),
    { concurrency: 2 },
  );
  const changes = [...parseDiff(mine).changes, ...parseDiff(other).changes];
  const candidates = rows.flatMap(({ lens, items }) => {
    if (!items) {
      notes.push("AI " + lens + " review unavailable.");
      return [];
    }
    return items
      .slice(0, 5)
      .filter(
        (f) =>
          JSON.stringify(f).length <= 2400 &&
          f.evidence.trim() &&
          changes.some(
            (c) =>
              c.path === f.path && c.line === f.startLine && c.text.includes(f.evidence.trim()),
          ),
      )
      .map((f, index) => ({
        // Model ids are free text and collide across lenses ("1"), so the candidate gets its own.
        id: lens + ":" + f.path + ":" + f.startLine + ":" + index,
        severity: f.severity,
        lens,
        path: f.path,
        startLine: f.startLine,
        endLine: f.endLine,
        title: f.title,
        trigger: f.trigger,
        impact: f.impact,
        evidence: f.evidence,
        suggestion: f.suggestion,
        verified: false,
      }));
  });
  if (!candidates.length) return { findings: [], notes };
  const verified = yield* ask("verifier", candidates);
  if (!verified) notes.push("AI verification unavailable.");
  const ids = new Set(candidates.map((c) => c.id));
  const exact = new Set(verified?.flatMap((v) => (ids.has(v.id) ? [v.id] : [])));
  // A verifier that rewrote the id can still confirm by location, but never by borrowing another candidate's id.
  const loose = verified?.filter((v) => !ids.has(v.id)) ?? [];
  const confirmed = (c: TeamReviewFinding) =>
    !verified ||
    exact.has(c.id) ||
    loose.some((v) => v.path === c.path && v.startLine === c.startLine && v.title === c.title);
  const findings = candidates.filter(confirmed).map((c) => ({ ...c, verified: verified !== null }));
  return { findings, notes };
});
