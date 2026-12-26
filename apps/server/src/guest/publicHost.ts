// team-layer: the public address of guest invites (team/PROJECTS_PLAN.md slice 5). T3 Connect's
// hostname when it has one (upstream); otherwise Tailscale Funnel, turned on when an invite is
// created and off once no invite can use it. Decisions live in publicHostPlan.ts.
import { GuestShareCreateError } from "@t3tools/contracts/guestShare";
import { readTailscaleStatus, runTailscaleFunnelCommand } from "@t3tools/tailscale";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as HttpServer from "effect/http/HttpServer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { CloudManagedEndpointRuntime } from "../cloud/ManagedEndpointRuntime.ts";
import { forkParked } from "../serverActivation.ts";
import { loopbackUrlHostForAddress } from "../startupAccess.ts";
import {
  funnelAction,
  funnelOffArgs,
  funnelOnArgs,
  funnelPlan,
  GUEST_FUNNEL_PATHS,
  isFunnelHost,
  type LocalTarget,
  openFunnelShares,
  type TailscaleProbe,
  tailscaleFailureOf,
} from "./publicHostPlan.ts";
import { shareInFlight } from "./shareInFlight.ts";

// Also how often Funnel's host is re-read while it is on, so guest requests only read a cache.
const RECONCILE_INTERVAL = Duration.seconds(30);
// A link is stored just after `ensure` returns; until then no open share names Funnel's host.
const ENSURE_GRACE_MS = 2 * Duration.toMillis(RECONCILE_INTERVAL);

export class GuestPublicHost extends Context.Service<
  GuestPublicHost,
  {
    /** Whether a share's host still reaches this server. Reads caches only: guest requests call it. */
    readonly serves: (host: string) => Effect.Effect<boolean>;
    /** The host for a new link. Turns Funnel on when Connect has no hostname. */
    readonly ensure: Effect.Effect<string, GuestShareCreateError>;
  }
>()("t3/guest/publicHost/GuestPublicHost") {}

const sameTarget = (a: LocalTarget | null, b: LocalTarget) =>
  a !== null && a.host === b.host && a.port === b.port;

const make = Effect.gen(function* () {
  const managedEndpoint = yield* CloudManagedEndpointRuntime;
  const server = yield* HttpServer.HttpServer;
  const sql = yield* SqlClient.SqlClient;
  const context = yield* Effect.context<ChildProcessSpawner.ChildProcessSpawner>();
  const lock = yield* Semaphore.make(1);
  // What this server published, and when it last handed out Funnel's host.
  const published = yield* Ref.make<LocalTarget | null>(null);
  const funnelHostCache = yield* Ref.make<string | null>(null);
  const lastEnsuredAt = yield* Ref.make(0);

  const connectHostname = shareInFlight(
    managedEndpoint.inspectConnector.pipe(Effect.map((facts) => facts?.hostname ?? null)),
  );

  const probe: Effect.Effect<TailscaleProbe> = readTailscaleStatus.pipe(
    Effect.map((status): TailscaleProbe => ({ _tag: "status", status })),
    Effect.catch((error) =>
      Effect.succeed<TailscaleProbe>({ _tag: "failed", failure: tailscaleFailureOf(error) }),
    ),
    Effect.provide(context),
  );

  const localTarget = Effect.sync((): LocalTarget | null => {
    const address = server.address;
    if (typeof address === "string" || !("port" in address)) return null;
    return { host: loopbackUrlHostForAddress(address), port: address.port };
  });

  // A path that is already off fails; the others still go.
  const turnOff = Effect.forEach(
    GUEST_FUNNEL_PATHS,
    (path) => runTailscaleFunnelCommand(funnelOffArgs(path)).pipe(Effect.ignore),
    { discard: true },
  ).pipe(
    Effect.andThen(Ref.set(published, null)),
    Effect.andThen(Ref.set(funnelHostCache, null)),
    Effect.provide(context),
  );

  const turnOn = (target: LocalTarget) =>
    Effect.forEach(
      GUEST_FUNNEL_PATHS,
      (path) => runTailscaleFunnelCommand(funnelOnArgs(path, target)),
      { discard: true },
    ).pipe(
      Effect.provide(context),
      // With some paths missing a link would open broken, and the next invite has to try again.
      Effect.onError(() => turnOff),
      Effect.andThen(Ref.set(published, target)),
    );

  const readStoredShares = sql<{
    readonly host: string | null;
    readonly expires_at: string | null;
    readonly archived: number;
  }>`
    SELECT json_extract(payload_json, '$.guestShare.host') AS host,
      json_extract(payload_json, '$.guestShare.expiresAt') AS expires_at,
      json_extract(payload_json, '$.archivedAt') IS NOT NULL AS archived
    FROM orchestration_v2_projection_threads
    WHERE deleted_at IS NULL AND json_extract(payload_json, '$.guestShare.id') IS NOT NULL
  `.pipe(
    Effect.map((rows) =>
      rows.map((row) => ({
        host: row.host,
        expiresAt: row.expires_at,
        archived: row.archived !== 0,
      })),
    ),
  );

  const reconcile = (when: "start" | "running" | "quit") =>
    lock.withPermits(1)(
      Effect.gen(function* () {
        const target = yield* Ref.get(published);
        // While Funnel is off only a restart can find shares that need it.
        if (when !== "start" && target === null) return;
        const nowMs = DateTime.toEpochMillis(yield* DateTime.now);
        const openShares = openFunnelShares(yield* readStoredShares, nowMs);
        const recentlyEnsured = nowMs - (yield* Ref.get(lastEnsuredAt)) < ENSURE_GRACE_MS;
        const action = funnelAction({ openShares, published: target !== null });
        if (action === "off") {
          if (when === "quit" || !recentlyEnsured) yield* turnOff;
          return;
        }
        if (action === "none" && target === null) return;
        const plan = funnelPlan(yield* probe);
        yield* Ref.set(funnelHostCache, plan.ok ? plan.host : null);
        const local = yield* localTarget;
        if (action === "on" && plan.ok && local !== null) yield* turnOn(local);
      }),
    );

  yield* forkParked(
    reconcile("start").pipe(
      // Until it worked once: open invites from before the restart need it, and so does closing them.
      Effect.tapCause((cause) => Effect.logWarning("guest Funnel check failed", { cause })),
      // oxlint-disable-next-line t3code/no-unbounded-retry -- it must keep trying: paths left up after a restart stay public until one check works
      Effect.retry(Schedule.spaced(RECONCILE_INTERVAL)),
      Effect.andThen(
        reconcile("running").pipe(
          Effect.catchCause((cause) => Effect.logWarning("guest Funnel check failed", { cause })),
          Effect.repeat(Schedule.spaced(RECONCILE_INTERVAL)),
        ),
      ),
      Effect.catchCause((cause) => Effect.logWarning("guest Funnel stopped", { cause })),
    ),
  );
  // Closing the last invite and quitting before the next check would leave the paths up.
  yield* Effect.addFinalizer(() => reconcile("quit").pipe(Effect.ignore));

  const serves = (host: string) =>
    isFunnelHost(host)
      ? Ref.get(funnelHostCache).pipe(Effect.map((cached) => cached === host))
      : connectHostname.pipe(Effect.map((hostname) => hostname === host));

  const ensure = lock.withPermits(1)(
    Effect.gen(function* () {
      const connect = yield* connectHostname;
      if (connect !== null) return connect;
      const plan = funnelPlan(yield* probe);
      if (!plan.ok) return yield* new GuestShareCreateError({ reason: plan.failure });
      const local = yield* localTarget;
      if (local === null) return yield* new GuestShareCreateError({ reason: "tailscale_failed" });
      yield* Ref.set(lastEnsuredAt, DateTime.toEpochMillis(yield* DateTime.now));
      if (!sameTarget(yield* Ref.get(published), local)) {
        yield* turnOn(local).pipe(
          Effect.mapError(
            (error) => new GuestShareCreateError({ reason: tailscaleFailureOf(error) }),
          ),
        );
      }
      yield* Ref.set(funnelHostCache, plan.host);
      return plan.host;
    }),
  );

  return GuestPublicHost.of({ serves, ensure });
});

export const layer = Layer.effect(GuestPublicHost, make);
