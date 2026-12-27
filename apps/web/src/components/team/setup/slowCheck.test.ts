import { expect, it } from "vite-plus/test";

import { isSlowCheck } from "./slowCheck";

const failed = (message: string, installed = true) => ({
  installed,
  status: "error" as "error" | "warning",
  message,
});

it("tells a check that ran out of time from an AI that cannot start", () => {
  expect(isSlowCheck(failed("Claude is installed but failed to run. Timed out."))).toBe(true);
  expect(
    isSlowCheck({
      ...failed("Timed out after 25s while checking Claude account status."),
      status: "warning",
    }),
  ).toBe(true);
  expect(isSlowCheck(failed("Claude is installed but failed to run."))).toBe(false);
  expect(isSlowCheck(failed("Timed out while looking for Claude.", false))).toBe(false);
  expect(isSlowCheck({ ...failed("It timed out once."), status: "ready" })).toBe(false);
  expect(isSlowCheck(null)).toBe(false);
});
