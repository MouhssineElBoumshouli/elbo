/**
 * team-layer: sends Elbo's opt-in problem reports to Elbo's own PostHog project. Nothing leaves the
 * computer without a build key and the person's "yes" in Settings, and every report is scrubbed.
 *
 * @module ProblemReportSender
 */
import { resolveTelemetryStatus } from "@t3tools/shared/otelEnvironment";
import * as HostProcess from "@t3tools/shared/HostProcess";
import {
  ELBO_POSTHOG_HOST,
  isProblemReportEvent,
  problemReportsActive,
  problemReportsChoiceFromSettings,
  scrubReport,
} from "@t3tools/shared/problemReports";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Semaphore from "effect/Semaphore";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as NodeOS from "node:os";

import packageJson from "../../../package.json" with { type: "json" };
import * as ServerConfig from "../../config.ts";
import * as ManagedPolicy from "../../policy/ManagedPolicy.ts";
import { getTelemetryIdentity } from "../../telemetry/Identify.ts";

// Elbo's own PostHog project key, from the release build (ELBO_POSTHOG_KEY); empty in every other
// build, and then nothing is ever sent.
declare const __ELBO_POSTHOG_KEY__: string | undefined;
export const BUILD_POSTHOG_KEY =
  typeof __ELBO_POSTHOG_KEY__ === "undefined" ? "" : __ELBO_POSTHOG_KEY__;
/** The build's key; tests swap it to prove what a keyed build sends. */
export const ElboPosthogKey = Context.Reference<string>("elbo/telemetry/ElboPosthogKey", {
  defaultValue: () => BUILD_POSTHOG_KEY,
});

interface QueuedReport {
  readonly uuid: string;
  readonly event: string;
  readonly timestamp: string;
  readonly properties: Readonly<Record<string, unknown>>;
}

const FLUSH_INTERVAL = "10 seconds";
const SEND_TIMEOUT = "10 seconds";
const SHUTDOWN_FLUSH_TIMEOUT = "1 second";
const RETRY_DELAY_MS = 5 * 60_000;
// Reports are rare, so the cap only bounds a computer that stays offline.
const MAX_QUEUED = 50;
// These statuses reject the batch itself, so retrying cannot help.
const REJECTED_STATUSES = new Set([400, 401, 413]);

export const makeProblemReportSender = Effect.gen(function* () {
  const key = yield* ElboPosthogKey;
  const environment = yield* HostProcess.Environment;
  const platform = yield* HostProcess.Platform;
  const deniedByPolicy = ManagedPolicy.deniedBy(yield* ManagedPolicy.ManagedPolicy, "telemetry");
  const httpClient = yield* HttpClient.HttpClient;
  const { settingsPath } = yield* ServerConfig.ServerConfig;
  const fileSystem = yield* FileSystem.FileSystem;
  const random = yield* SecureRandom.SecureRandom;
  const { installId } = yield* getTelemetryIdentity;
  const queue = yield* Ref.make<ReadonlyArray<QueuedReport>>([]);
  const retryAt = yield* Ref.make(0);
  // The background flush and the shutdown flush must not send the same reports at once.
  const flushLock = yield* Semaphore.make(1);

  const readChoice = yield* fileSystem.readFileString(settingsPath).pipe(
    Effect.map(problemReportsChoiceFromSettings),
    Effect.orElseSucceed(() => "unset" as const),
    Effect.cachedWithTTL("5 seconds"),
  );
  // The environment is read each time: the desktop fills in the login shell's opt-out later.
  const allowed = Effect.gen(function* () {
    if (installId === null) return false;
    if (resolveTelemetryStatus({ env: environment, deniedByPolicy }).effectiveTier === "off") {
      return false;
    }
    return problemReportsActive({ key, choice: yield* readChoice });
  });

  const send = (reports: ReadonlyArray<QueuedReport>) =>
    HttpClientRequest.post(`${ELBO_POSTHOG_HOST}/batch/`).pipe(
      HttpClientRequest.bodyJson({
        api_key: key,
        batch: reports.map(({ uuid, event, timestamp, properties }) => ({
          uuid,
          event,
          timestamp,
          distinct_id: installId,
          properties: {
            ...(scrubReport(properties) as Record<string, unknown>),
            installId,
            $process_person_profile: false,
            appVersion: packageJson.version,
            channel: ServerConfig.telemetryChannel,
            ...(platform === "win32" ? { windowsVersion: NodeOS.release() } : {}),
          },
        })),
      }),
      Effect.flatMap(httpClient.execute),
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.timeout(SEND_TIMEOUT),
    );

  const flush = Effect.gen(function* () {
    const reports = yield* Ref.getAndSet(queue, []);
    // Reports queued before a "no" are dropped with it.
    if (reports.length === 0 || !(yield* allowed)) return;
    const sent = yield* Effect.result(send(reports));
    if (Result.isSuccess(sent)) return;
    const error = sent.failure;
    const rejected =
      error._tag === "HttpClientError" &&
      error.reason._tag === "StatusCodeError" &&
      REJECTED_STATUSES.has(error.reason.response.status);
    yield* Effect.logDebug("Failed to send problem reports", { rejected, cause: error });
    if (rejected) return;
    yield* Ref.update(queue, (newer) => [...reports, ...newer].slice(-MAX_QUEUED));
    yield* Ref.set(retryAt, (yield* Clock.currentTimeMillis) + RETRY_DELAY_MS);
  }).pipe(flushLock.withPermit);

  const flushWhenDue = Effect.gen(function* () {
    if ((yield* Clock.currentTimeMillis) >= (yield* Ref.get(retryAt))) yield* flush;
  });

  const record = Effect.fn("ProblemReportSender.record")(function* (
    event: string,
    properties: Readonly<Record<string, unknown>> = {},
  ) {
    if (!isProblemReportEvent(event) || !(yield* allowed)) return false;
    // Catch Node UUID defects too; best-effort reports drop events without UUIDs.
    const uuid = yield* Effect.exit(random.uuidV7());
    if (Exit.isFailure(uuid)) return false;
    const timestamp = DateTime.formatIso(yield* DateTime.now);
    yield* Ref.update(queue, (current) =>
      [...current, { uuid: uuid.value, event, timestamp, properties }].slice(-MAX_QUEUED),
    );
    return true;
  });

  yield* Effect.forever(Effect.sleep(FLUSH_INTERVAL).pipe(Effect.andThen(flushWhenDue)), {
    disableYield: true,
  }).pipe(Effect.forkScoped);
  yield* Effect.addFinalizer(() =>
    flush.pipe(Effect.timeout(SHUTDOWN_FLUSH_TIMEOUT), Effect.ignore),
  );

  return { record, flush };
});
