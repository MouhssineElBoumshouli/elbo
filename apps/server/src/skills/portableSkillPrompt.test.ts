import { assert, it } from "@effect/vitest";
import { portableInstructions } from "./portableSkillPrompt.ts";

const doc = (origin: "team" | "personal", body: string, name = "review") => ({
  skill: { name, origin, path: "/" + origin, enabled: true },
  body,
});
const docs = [
  doc("team", "team instructions"),
  doc("personal", "personal instructions"),
  doc("personal", "other", "notes"),
];
it("resolves plain names in workspace order and deduplicates aliases", () => {
  const result = portableInstructions("$review $team:review $personal:review $notes", [], docs);
  assert.equal(result.match(/<portable_skill /g)?.length, 3);
  assert.include(result, 'name="review" origin="team"');
  assert.include(result, "personal instructions");
  assert.include(result, "other");
});
it("preserves native precedence while allowing explicit aliases", () => {
  const native = [{ name: "Review", enabled: true, path: "/native" }];
  assert.equal(portableInstructions("$review", native, docs), "");
  assert.include(portableInstructions("$team:review", native, docs), "team instructions");
});
it("only scans current tokens and never follows references in instructions", () => {
  const history = "previous request: $review";
  const current = "x$review $review. $notes";
  const instructions = portableInstructions(
    current,
    [],
    [...docs.slice(0, 2), doc("personal", "$review", "notes")],
    history + "\n" + current,
  );
  assert.isTrue(instructions.startsWith(history + "\n" + current + "\n\n<portable_skill"));
  assert.notInclude(instructions, "team instructions");
  assert.equal(portableInstructions("$2k", [], [doc("team", "currency", "2k")]), "");
});
it("counts UTF-8 bytes including delimiters and skips entire over-budget blocks", () => {
  const result = portableInstructions(
    "$review $notes",
    [],
    [doc("team", "\u00e9".repeat(16000)), doc("personal", "x".repeat(900), "notes")],
  );
  assert.isAtMost(new TextEncoder().encode(result).length, 32768);
  assert.include(result, "</portable_skill>");
  assert.notInclude(result, "notes");
});
