import { expect, it } from "vite-plus/test";

import { seenText } from "./seenText";

it("says a teammate with the app open is here, and when the others were", () => {
  const now = Date.parse("2026-12-22T12:00:00.000Z");
  expect(seenText("2026-12-22T11:53:00.000Z", now)).toBe("here now");
  expect(seenText("2026-12-22T11:51:00.000Z", now)).toMatch(/^seen /u);
});
