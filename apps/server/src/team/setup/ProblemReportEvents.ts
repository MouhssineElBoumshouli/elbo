/**
 * team-layer: the events behind Elbo's opt-in problem reports (team/FINISH_LINE.md). What each
 * holds is decided by the pure helpers in `@t3tools/shared/problemReports`; whether anything leaves
 * the computer is decided by `AnalyticsService` (a build key and the person's "yes").
 *
 * @module ProblemReportEvents
 */
import { classifyTurnFailure } from "@t3tools/shared/limitFailure";
import { problemReportAi, setupFailures, setupSummary } from "@t3tools/shared/problemReports";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import * as ServerConfig from "../../config.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ProviderRegistry from "../../provider/ProviderRegistry.ts";
import { forkParked } from "../../serverActivation.ts";
import * as AnalyticsService from "../../telemetry/AnalyticsService.ts";

const errorKind = (message: string) =>
  classifyTurnFailure({ class: null, code: null, message, resetAt: null }).kind;

const make = Effect.gen(function* () {
  const analytics = yield* AnalyticsService.AnalyticsService;
  const registry = yield* ProviderRegistry.ProviderRegistry;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const fs = yield* FileSystem.FileSystem;
  const { stateDir } = yield* ServerConfig.ServerConfig;
  const firstChatMarker = `${stateDir}/problem-reports-first-chat`;

  // Provider checks repeat often; only a change in the yes/no picture is worth a report.
  const lastSummary = yield* Ref.make("");
  const reportedFailures = yield* Ref.make(new Set<string>());
  const onProviders = Effect.fn("ProblemReportEvents.onProviders")(function* (
    providers: Parameters<typeof setupSummary>[0],
  ) {
    const agents = setupSummary(providers);
    const key = Object.entries(agents)
      .map(([ai, seen]) => `${ai}:${seen.installed}:${seen.signedIn}`)
      .join(",");
    if ((yield* Ref.getAndSet(lastSummary, key)) !== key) {
      yield* analytics.record("elbo.setup_checked", { agents });
    }
    for (const failure of setupFailures(providers, errorKind)) {
      const failureKey = `${failure.ai}:${failure.errorKind}`;
      const isNew = yield* Ref.modify(reportedFailures, (seen) =>
        seen.has(failureKey) ? [false, seen] : [true, new Set(seen).add(failureKey)],
      );
      if (isNew) yield* analytics.record("elbo.setup_step_failed", failure);
    }
  });

  const firstChatDone = yield* Ref.make(
    yield* fs.exists(firstChatMarker).pipe(Effect.orElseSucceed(() => false)),
  );
  const onRunEnded = Effect.fn("ProblemReportEvents.onRunEnded")(function* (
    providerInstanceId: string,
    succeeded: boolean,
  ) {
    if (yield* Ref.getAndSet(firstChatDone, true)) return;
    yield* fs.writeFileString(firstChatMarker, "").pipe(Effect.ignore);
    const driver = (yield* registry.getProviders).find(
      (provider) => provider.instanceId === providerInstanceId,
    )?.driver;
    yield* analytics.record("elbo.first_chat", {
      ai: driver === undefined ? "other" : problemReportAi(driver),
      succeeded,
    });
  });

  yield* forkParked(
    registry.getProviders.pipe(
      Effect.flatMap(onProviders),
      Effect.andThen(Stream.runForEach(registry.streamChanges, onProviders)),
    ),
  );
  yield* forkParked(
    Stream.runForEach(orchestrator.streamDomainEvents, (event) =>
      event.type === "run.updated" &&
      (event.payload.status === "completed" || event.payload.status === "failed")
        ? onRunEnded(event.payload.providerInstanceId, event.payload.status === "completed")
        : Effect.void,
    ).pipe(Effect.catch((cause) => Effect.logWarning("Problem report events stopped.", { cause }))),
  );
});

export const ProblemReportEventsLive = Layer.effectDiscard(make);
