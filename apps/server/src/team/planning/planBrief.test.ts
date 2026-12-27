import { assert, describe, it } from "@effect/vitest";

import { briefText } from "./planBrief.ts";
import { weekendBrief } from "./planFixtures.testkit.ts";
import { writerPrompt } from "./planPrompts.ts";

const undated = { ...weekendBrief, deadline: "", deadlineDays: 42 };

describe("a brief without a date", () => {
  it("never shows the writer a length nobody gave", () => {
    const text = briefText({
      ...undated,
      people: [{ name: "Sara", skills: [], hours: 30 }],
    });
    assert.include(text, "Deadline: none given");
    assert.include(text, "about 5 hours a week");
    assert.notInclude(text, "42");
    assert.notInclude(text, "30 hours");
  });

  it("asks for steps in order instead of weeks", () => {
    assert.include(writerPrompt(undated, "small"), "never name or assume one");
    assert.notInclude(writerPrompt(undated, "small"), "Lay the steps out by week");
    assert.notInclude(writerPrompt(weekendBrief, "small"), "never name or assume one");
  });
});
