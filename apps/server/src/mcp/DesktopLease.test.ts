import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as TestClock from "effect/testing/TestClock";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import { claimDesktop, DesktopLease, holdDesktop } from "./DesktopLease.ts";

it.effect("only one concurrent owner wins until release", () =>
  Effect.gen(function* () {
    const lease = yield* DesktopLease;
    const results = yield* Effect.forEach(
      ["a", "b"],
      (ownerId) => lease.acquire({ ownerId, ttlMs: 100 }),
      { concurrency: "unbounded" },
    );
    const winners = results.filter((r) => r.acquired);
    assert.lengthOf(winners, 1);
    const winner = winners[0];
    assert.isDefined(winner);
    const ownerId = results[0]?.acquired ? "a" : "b";
    assert.deepEqual(yield* lease.acquire({ ownerId, ttlMs: 100 }), {
      acquired: false,
      holderOwnerId: ownerId,
      expiresAtMs: 100,
    });
    assert.isFalse(yield* lease.release("wrong"));
    assert.isTrue(yield* lease.release(winner.leaseId));
    assert.isTrue((yield* lease.acquire({ ownerId: "next", ttlMs: 100 })).acquired);
  }).pipe(Effect.provide(DesktopLease.layer)),
);

it.effect("heartbeat extends expiry and expired IDs cannot affect a successor", () =>
  Effect.gen(function* () {
    const lease = yield* DesktopLease;
    const input = { ownerId: "a", ttlMs: 100 };
    const first = yield* lease.acquire(input);
    if (!first.acquired) return assert.fail("expected lease");
    yield* TestClock.adjust(50);
    assert.isTrue(yield* lease.heartbeat(first.leaseId, 100));
    yield* TestClock.adjust(50);
    assert.isFalse((yield* lease.acquire(input)).acquired);
    yield* TestClock.adjust(50);
    assert.isFalse(yield* lease.heartbeat(first.leaseId, 100));
    assert.isTrue((yield* lease.acquire(input)).acquired);
    assert.isFalse(yield* lease.release(first.leaseId));
    assert.isFalse(yield* lease.heartbeat(first.leaseId, 100));
  }).pipe(Effect.provide(DesktopLease.layer)),
);

it.effect("a second desktop task is refused while the first one holds the desktop", () =>
  Effect.gen(function* () {
    const lease = yield* DesktopLease;
    const first = yield* claimDesktop(lease, "task-a");
    const busy = yield* Effect.flip(claimDesktop(lease, "task-b"));
    assert.equal(busy.code, "invalid_request");
    assert.include(busy.message, "Another task is using the desktop");
    assert.isTrue(yield* lease.release(first));
    assert.isString(yield* claimDesktop(lease, "task-b"));
  }).pipe(Effect.provide(DesktopLease.layer)),
);

it.effect("the holder heartbeats while the task runs and releases when it ends", () =>
  Effect.gen(function* () {
    const lease = yield* DesktopLease;
    const scope = yield* Scope.make();
    const done = yield* Ref.make(false);
    const leaseId = yield* claimDesktop(lease, "task-a");
    yield* holdDesktop(lease, leaseId, Ref.get(done), scope);
    // Past the original TTL, the heartbeat must still be holding the desktop.
    yield* TestClock.adjust("6 minutes");
    assert.isFalse((yield* lease.acquire({ ownerId: "task-b", ttlMs: 100 })).acquired);
    yield* Ref.set(done, true);
    yield* TestClock.adjust("1 minute");
    assert.isTrue((yield* lease.acquire({ ownerId: "task-b", ttlMs: 100 })).acquired);
    yield* Scope.close(scope, Exit.void);
  }).pipe(Effect.provide(DesktopLease.layer)),
);

it.effect("the holder releases the desktop when it is interrupted", () =>
  Effect.gen(function* () {
    const lease = yield* DesktopLease;
    const scope = yield* Scope.make();
    const leaseId = yield* claimDesktop(lease, "task-a");
    yield* holdDesktop(lease, leaseId, Effect.succeed(false), scope);
    yield* Effect.yieldNow;
    yield* Scope.close(scope, Exit.void);
    assert.isTrue((yield* lease.acquire({ ownerId: "task-b", ttlMs: 100 })).acquired);
  }).pipe(Effect.provide(DesktopLease.layer)),
);
