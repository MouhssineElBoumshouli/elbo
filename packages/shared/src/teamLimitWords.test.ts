import { describe, expect, it } from "vite-plus/test";

import { teamCheckedAgo, teamLimitLine, teamResetPhrase } from "./teamLimitWords.ts";

// Wednesday 2026-12-09, 10:00 UTC.
const NOW = Date.parse("2026-12-09T10:00:00Z");
const UTC = { locale: "en-GB", timeZone: "UTC" };

describe("teamLimitWords", () => {
  it("says what is left and when it resets, as the AI's own page does", () => {
    expect(teamLimitLine(68.4, Date.parse("2026-12-11T09:00:00Z"), NOW, UTC)).toBe(
      "68% left · resets Fri 9:00",
    );
    expect(teamLimitLine(100, null, NOW, UTC)).toBe("100% left");
  });

  it("names today, tomorrow, the weekday, then the date", () => {
    expect(teamResetPhrase(Date.parse("2026-12-09T10:40:00Z"), NOW, UTC)).toBe("resets in 40 min");
    expect(teamResetPhrase(Date.parse("2026-12-09T14:00:00Z"), NOW, UTC)).toBe(
      "resets today 14:00",
    );
    expect(teamResetPhrase(Date.parse("2026-12-10T09:00:00Z"), NOW, UTC)).toBe(
      "resets tomorrow 9:00",
    );
    expect(teamResetPhrase(Date.parse("2026-12-18T09:00:00Z"), NOW, UTC)).toBe("resets 18 Dec");
    expect(teamResetPhrase(NOW, NOW, UTC)).toBe("resets now");
  });

  it("follows the person's time zone for today and tomorrow", () => {
    // 23:30 UTC on the 9th is already the 10th in Tokyo.
    const tokyo = { locale: "en-GB", timeZone: "Asia/Tokyo" };
    expect(teamResetPhrase(Date.parse("2026-12-09T23:30:00Z"), NOW, tokyo)).toBe(
      "resets tomorrow 8:30",
    );
  });

  it("says how fresh the numbers are", () => {
    expect(teamCheckedAgo(NOW - 20_000, NOW)).toBe("checked just now");
    expect(teamCheckedAgo(NOW - 2 * 60_000, NOW)).toBe("checked 2 min ago");
    expect(teamCheckedAgo(NOW - 3 * 3_600_000, NOW)).toBe("checked 3 h ago");
    expect(teamCheckedAgo(NOW - 26 * 3_600_000, NOW)).toBe("checked 1 day ago");
    expect(teamCheckedAgo(Number.NaN, NOW)).toBe("");
    expect(teamCheckedAgo(NOW, Number.NaN)).toBe("");
  });
});
