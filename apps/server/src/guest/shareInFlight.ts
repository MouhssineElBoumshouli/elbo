// team-layer: upstream's connector coalescing, moved out of GuestShareService because GuestPublicHost
// is what asks the connector here.
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";

/** Concurrent callers share one in-flight run, never a finished one, so each new call sees now. */
export function shareInFlight<A>(effect: Effect.Effect<A>): Effect.Effect<A> {
  let inFlight: Deferred.Deferred<A, "retry"> | null = null;
  // Uninterruptible between publishing the Deferred and settling it: one left unsettled would hang
  // every later caller.
  const shared: Effect.Effect<A> = Effect.uninterruptibleMask((restore) => {
    if (inFlight !== null) {
      // The leading caller was interrupted: run again rather than fail this one.
      return restore(Deferred.await(inFlight)).pipe(Effect.catch(() => restore(shared)));
    }
    const deferred = Deferred.makeUnsafe<A, "retry">();
    inFlight = deferred;
    return restore(effect).pipe(
      Effect.onExit((exit) => {
        inFlight = null;
        return Exit.isSuccess(exit)
          ? Deferred.succeed(deferred, exit.value)
          : Deferred.fail(deferred, "retry");
      }),
    );
  });
  return shared;
}
