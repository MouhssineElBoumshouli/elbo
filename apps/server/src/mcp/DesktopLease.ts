import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import type * as Scope from "effect/Scope";

interface Holder {
  readonly ownerId: string;
  readonly leaseId: string;
  readonly expiresAtMs: number;
}
type Acquisition =
  | { acquired: true; leaseId: string }
  | { acquired: false; holderOwnerId: string; expiresAtMs: number };

function expiry(now: number, ttlMs: number) {
  if (ttlMs <= 0 || !Number.isSafeInteger(now + ttlMs))
    throw new RangeError("Expected a positive integer lease duration in milliseconds.");
  return now + ttlMs;
}

const makeDesktopLease = Effect.gen(function* () {
  const random = yield* SecureRandom.SecureRandom;
  const state = yield* Ref.make<Holder | undefined>(undefined);
  const acquire = Effect.fn("DesktopLease.acquire")(function* ({
    ownerId,
    ttlMs,
  }: {
    ownerId: string;
    ttlMs: number;
  }) {
    const now = yield* Clock.currentTimeMillis;
    const leaseId = yield* random.uuidV4();
    return yield* Ref.modify(state, (holder): [Acquisition, Holder] => {
      if (holder && holder.expiresAtMs > now)
        return [
          { acquired: false, holderOwnerId: holder.ownerId, expiresAtMs: holder.expiresAtMs },
          holder,
        ];
      return [
        { acquired: true, leaseId },
        { leaseId, ownerId, expiresAtMs: expiry(now, ttlMs) },
      ];
    });
  });
  const heartbeat = Effect.fn("DesktopLease.heartbeat")(function* (leaseId: string, ttlMs: number) {
    const now = yield* Clock.currentTimeMillis;
    return yield* Ref.modify(state, (holder) => {
      if (!holder || holder.leaseId !== leaseId || holder.expiresAtMs <= now)
        return [false, holder];
      return [true, { ...holder, expiresAtMs: expiry(now, ttlMs) }];
    });
  });
  const release = (leaseId: string) =>
    Ref.modify(state, (holder) =>
      holder?.leaseId === leaseId ? [true, undefined] : [false, holder],
    );
  return { acquire, heartbeat, release };
});

export class DesktopLease extends Context.Service<
  DesktopLease,
  Effect.Success<typeof makeDesktopLease>
>()("t3/mcp/DesktopLease") {
  static readonly layer = Layer.effect(this, makeDesktopLease).pipe(
    Layer.provide(SecureRandom.layerWebCrypto),
  );
}

type Lease = DesktopLease["Service"];
// The TTL outlives several heartbeats, so a crashed holder frees the desktop within minutes.
const DESKTOP_LEASE_TTL_MS = 5 * 60_000;
const HEARTBEAT = "1 minute";

export const claimDesktop = Effect.fn("DesktopLease.claim")(function* (
  lease: Lease,
  ownerId: string,
) {
  const claim = yield* lease.acquire({ ownerId, ttlMs: DESKTOP_LEASE_TTL_MS });
  if (claim.acquired) return claim.leaseId;
  return yield* new OrchestratorMcpFailure({
    code: "invalid_request",
    message:
      "Another task is using the desktop. No subagent was started. Try again after it finishes.",
  });
});

/** Keeps the lease while the task runs and always releases it, even when interrupted. */
export const holdDesktop = Effect.fn("DesktopLease.hold")(function* (
  lease: Lease,
  leaseId: string,
  finished: Effect.Effect<boolean>,
  scope: Scope.Scope,
) {
  const hold = Effect.gen(function* () {
    while (true) {
      yield* Effect.sleep(HEARTBEAT);
      if (yield* finished) return;
      if (!(yield* lease.heartbeat(leaseId, DESKTOP_LEASE_TTL_MS))) return;
    }
  });
  yield* hold.pipe(Effect.ensuring(lease.release(leaseId)), Effect.forkIn(scope));
});
