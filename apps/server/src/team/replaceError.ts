import * as Effect from "effect/Effect";

/** Logs what really failed, then fails with `make()`, whose words are for the person. */
export const replaceError =
  <Next>(make: () => Next) =>
  <A, E, R>(self: Effect.Effect<A, E, R>): Effect.Effect<A, Next, R> =>
    self.pipe(
      Effect.tapError((cause) => Effect.logWarning("A team step failed.", { cause })),
      Effect.mapError(make),
    );
