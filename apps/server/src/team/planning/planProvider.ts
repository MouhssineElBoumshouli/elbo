import type { TextGenerationError } from "@t3tools/contracts/git";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { ClaudeSettings, CodexSettings } from "@t3tools/contracts/settings";
import type * as TextGenerationOperations from "@t3tools/provider-core/server/textGenerationOperations";
import type { TokenUsage } from "@t3tools/provider-core/server/textGenerationOperations";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ProcessRunner } from "../../processRunner.ts";
import { mergeClaudeProcessEnvironment } from "../../provider/Drivers/ClaudeHome.ts";
import { makeClaudeTextGeneration } from "../../textGeneration/ClaudeTextGeneration.ts";
import { makeCodexTextGeneration } from "../../textGeneration/CodexTextGeneration.ts";
import type { Ask } from "./planMethod.ts";
import type { PlanProvider } from "./planReview.ts";

export interface UsageRow extends TokenUsage {
  readonly step: string;
}

// The runner must use the person's Claude or Codex subscription, like a chat, never a billed key.
const API_KEY_VARIABLES = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "OPENAI_API_KEY",
  "CODEX_API_KEY",
];

export const withoutApiKeys = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(env).filter(([name]) => !API_KEY_VARIABLES.includes(name.toUpperCase())),
  );

export const DEFAULT_MODELS: Record<PlanProvider, string> = {
  codex: "gpt-6-astra",
  claude: "claude-sonnet-5-5",
};

/** The review is small (about 6k tokens a round), so it gets the strongest model at high effort. */
export const REVIEW_DEFAULTS: Record<
  PlanProvider,
  { readonly model: string; readonly effort: string }
> = {
  claude: { model: "claude-opus-5-5", effort: "high" },
  codex: { model: "gpt-6-astra", effort: "high" },
};

const STEP_TIMEOUT_MS = 10 * 60_000;
const decodeClaudeSettings = Schema.decodeEffect(ClaudeSettings);
const decodeCodexSettings = Schema.decodeEffect(CodexSettings);

const SIGN_IN_CHECKS: Record<PlanProvider, { args: ReadonlyArray<string>; ok: RegExp }> = {
  claude: { args: ["auth", "status"], ok: /"loggedIn":\s*true/ },
  codex: { args: ["login", "status"], ok: /logged in/i },
};

/** The providers whose CLI is installed and signed in on this computer. */
export const signedInProviders = Effect.fn("planning.signedInProviders")(function* () {
  const runner = yield* ProcessRunner;
  const env = withoutApiKeys(process.env);
  const checks = yield* Effect.forEach(Object.keys(SIGN_IN_CHECKS) as PlanProvider[], (provider) =>
    runner
      .run({ command: provider, args: SIGN_IN_CHECKS[provider].args, env, timeout: "20 seconds" })
      .pipe(
        Effect.map(
          (output) =>
            output.code === 0 && SIGN_IN_CHECKS[provider].ok.test(output.stdout + output.stderr),
        ),
        Effect.orElseSucceed(() => false),
        Effect.map((signedIn) => (signedIn ? [provider] : [])),
      ),
  );
  return checks.flat();
});

/**
 * An `Ask` on a provider instance's text-generation runner: a fresh, read-only call per turn, its
 * tokens added to `usage`. The app passes the person's configured instance; the scripts build one.
 */
export function askFromRunner(options: {
  readonly run: TextGenerationOperations.Runner;
  readonly provider: PlanProvider;
  readonly instanceId: ProviderInstanceId;
  readonly model: string;
  readonly effort: string;
  readonly cwd: string;
}) {
  const usage: UsageRow[] = [];
  const effortOption = options.provider === "claude" ? "effort" : "reasoningEffort";
  const ask: Ask<TextGenerationError> = (request) =>
    options
      .run({
        // The runner names its operation in errors only; planning has none of its own.
        operation: "generatePrContent",
        cwd: options.cwd,
        prompt: request.prompt,
        outputSchema: request.schema,
        modelSelection: {
          instanceId: options.instanceId,
          model: options.model,
          options: [{ id: effortOption, value: options.effort }],
        },
        timeoutMs: STEP_TIMEOUT_MS,
        onUsage: (tokens) => usage.push({ step: request.step, ...tokens }),
      })
      .pipe(Effect.tap(() => Effect.logInfo(`planning: ${options.provider} ${request.step} done`)));
  return { ask, usage };
}

/**
 * An `Ask` on Elbo's own text-generation path (the code that writes titles and PR texts), built
 * from the CLI on the person's login, without the app's settings. For the dev scripts.
 */
export const makeProviderAsk = Effect.fn("planning.makeProviderAsk")(function* (options: {
  readonly provider: PlanProvider;
  readonly model: string;
  readonly effort: string;
  readonly cwd: string;
}) {
  const env = withoutApiKeys(process.env);
  const generation =
    options.provider === "claude"
      ? yield* makeClaudeTextGeneration(
          yield* decodeClaudeSettings({}),
          yield* mergeClaudeProcessEnvironment({ homePath: "", enabled: true }, undefined, env),
        )
      : yield* makeCodexTextGeneration(yield* decodeCodexSettings({}), env);
  return askFromRunner({
    ...options,
    run: generation.run,
    instanceId: ProviderInstanceId.make(options.provider === "claude" ? "claudeAgent" : "codex"),
  });
});
