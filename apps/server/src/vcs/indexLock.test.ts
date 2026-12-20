import { assert, it } from "@effect/vitest";

import { isAbandonedIndexLock } from "./indexLock.ts";

const MINUTE = 60_000;
const NOW = 1_000 * MINUTE;

it("treats only an old lock as abandoned", () => {
  assert.isFalse(isAbandonedIndexLock(NOW - 9 * MINUTE, NOW));
  assert.isTrue(isAbandonedIndexLock(NOW - 10 * MINUTE, NOW));
  // Clock moved back, or the lock went away between the two checks.
  assert.isFalse(isAbandonedIndexLock(NOW + MINUTE, NOW));
  assert.isFalse(isAbandonedIndexLock(undefined, NOW));
});
