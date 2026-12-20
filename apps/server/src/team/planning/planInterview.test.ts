import { assert, describe, it } from "@effect/vitest";

import { briefText } from "./planBrief.ts";
import { teamBrief, weekendBrief } from "./planFixtures.testkit.ts";
import { nextQuestion, questionPrompt, questionsLeft } from "./planInterview.ts";

const answered = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    question: `Question ${index + 1}?`,
    answer: `Answer ${index + 1}`,
  }));

describe("questions before a plan", () => {
  it("asks fewer for a small project, and never past the limit", () => {
    assert.strictEqual(questionsLeft(weekendBrief), 3);
    assert.strictEqual(questionsLeft(teamBrief), 5);
    assert.strictEqual(questionsLeft({ ...teamBrief, answered: answered(4) }), 1);
    assert.strictEqual(questionsLeft({ ...teamBrief, answered: answered(9) }), 0);
  });

  it("sends what was answered so far, and keeps technology out of the questions", () => {
    const prompt = questionPrompt({ ...teamBrief, answered: answered(2) });
    assert.include(prompt, "- Question 2? → Answer 2");
    assert.include(prompt, "Never ask about technology");
    assert.include(prompt, "You can ask 3 more at most");
  });

  it("puts the suggestion first, once, and ends when the AI knows enough", () => {
    const reply = {
      enough: false,
      question: " Do people need an account? ",
      why: "Accounts add about two days.",
      suggestion: "No account",
      options: ["Yes, an account", "No account"],
    };
    assert.deepStrictEqual(nextQuestion(reply), {
      question: "Do people need an account?",
      why: "Accounts add about two days.",
      suggestion: "No account",
      options: ["No account", "Yes, an account"],
    });
    assert.isNull(nextQuestion({ ...reply, enough: true }));
    assert.isNull(nextQuestion({ ...reply, question: " " }));
  });
});

describe("the brief's text", () => {
  it("names the lead, and never reads missing hours as no time at all", () => {
    const text = briefText({
      ...teamBrief,
      lead: "Sara",
      people: teamBrief.people.map((person) => ({ ...person, hours: 0 })),
    });
    assert.include(text, "Project lead: Sara");
    assert.include(text, "hours not said");
    assert.notInclude(text, "0 hours in total");
  });
});
