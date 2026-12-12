import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as TestClock from "effect/testing/TestClock";

import * as ResetCreditCoordinator from "./resetCreditCoordinator.ts";

describe("ResetCreditCoordinator", () => {
  it.effect("re-sends the same idempotency key after a failed attempt, then clears it", () =>
    Effect.gen(function* () {
      const { redeem } = yield* ResetCreditCoordinator.ResetCreditCoordinator;
      const keys = yield* Ref.make<ReadonlyArray<string>>([]);
      const attempts = yield* Ref.make(0);
      const consume = (key: string) =>
        Effect.gen(function* () {
          yield* Ref.update(keys, (seen) => [...seen, key]);
          const attempt = yield* Ref.updateAndGet(attempts, (n) => n + 1);
          if (attempt === 1) return yield* Effect.fail("timed out" as const);
          return "reset" as const;
        });

      const first = yield* redeem("acct", consume).pipe(Effect.result);
      assert.isTrue(first._tag === "Failure");
      const second = yield* redeem("acct", consume);
      assert.strictEqual(second, "reset");
      yield* redeem("acct", consume);

      const seen = yield* Ref.get(keys);
      assert.strictEqual(seen.length, 3);
      assert.strictEqual(seen[0], seen[1]);
      assert.notStrictEqual(seen[1], seen[2]);
    }).pipe(Effect.provide(ResetCreditCoordinator.layerTest)),
  );

  it.effect("starts a fresh attempt after a settled failure", () =>
    Effect.gen(function* () {
      const { redeem } = yield* ResetCreditCoordinator.ResetCreditCoordinator;
      const keys = yield* Ref.make<ReadonlyArray<string>>([]);
      const consume = (key: string) =>
        Ref.update(keys, (seen) => [...seen, key]).pipe(
          Effect.andThen(Effect.fail("cooldown" as const)),
        );
      const isSettled = (error: "cooldown") => error === "cooldown";

      yield* redeem("acct", consume, isSettled).pipe(Effect.result);
      yield* redeem("acct", consume, isSettled).pipe(Effect.result);

      const seen = yield* Ref.get(keys);
      assert.strictEqual(seen.length, 2);
      assert.notStrictEqual(seen[0], seen[1]);
    }).pipe(Effect.provide(ResetCreditCoordinator.layerTest)),
  );

  // team-layer: a second window must not queue another spend.
  it.effect("refuses overlapping redemptions while allowing another account", () =>
    Effect.gen(function* () {
      const { redeem } = yield* ResetCreditCoordinator.ResetCreditCoordinator;
      const entered = yield* Deferred.make<void>();
      const release = yield* Deferred.make<void>();
      const first = yield* redeem("acct", () =>
        Effect.gen(function* () {
          yield* Deferred.succeed(entered, undefined);
          yield* Deferred.await(release);
          return "reset" as const;
        }),
      ).pipe(Effect.forkChild);
      yield* Deferred.await(entered);
      const duplicates = yield* Effect.all(
        Array.from({ length: 32 }, () =>
          redeem("acct", () => Effect.die("duplicate spend")).pipe(Effect.result),
        ),
        { concurrency: "unbounded" },
      );
      for (const duplicate of duplicates) {
        assert.isTrue(duplicate._tag === "Failure" && duplicate.failure._tag === "ResetInProgress");
      }
      assert.strictEqual(yield* redeem("other", () => Effect.succeed("reset" as const)), "reset");
      yield* Deferred.succeed(release, undefined);
      assert.strictEqual(yield* Fiber.join(first), "reset");
    }).pipe(Effect.provide(ResetCreditCoordinator.layerTest)),
  );

  it.effect("re-probes after a reset until the limits are fresh, then gives up", () =>
    Effect.gen(function* () {
      const stale = { usageLimits: { checkedAt: "t0", windows: [] } };
      const run = (freshFrom: number) =>
        Effect.gen(function* () {
          const probes = yield* Ref.make(0);
          const refresh = Ref.updateAndGet(probes, (n) => n + 1).pipe(
            Effect.map((n) =>
              n >= freshFrom ? { usageLimits: { checkedAt: `t${n}`, windows: [] } } : stale,
            ),
          );
          const fiber = yield* ResetCreditCoordinator.refreshAfterRedemption({
            outcome: "reset",
            getSnapshot: Effect.succeed(stale),
            refresh,
          }).pipe(Effect.forkChild);
          yield* TestClock.adjust("1 minute");
          return { confirmed: yield* Fiber.join(fiber), probes: yield* Ref.get(probes) };
        });

      assert.deepStrictEqual(yield* run(3), { confirmed: true, probes: 3 });
      assert.deepStrictEqual(yield* run(Infinity), { confirmed: false, probes: 4 });
    }),
  );
});
