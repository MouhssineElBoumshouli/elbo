import { assert, describe, it } from "@effect/vitest";

import { pickOwnFiles } from "./ownFiles.ts";

const quiet = { mine: [], others: [], othersWorked: false };
const pick = (over: Partial<Parameters<typeof pickOwnFiles>[0]>) =>
  pickOwnFiles({
    changed: ["a.js", "b.js"],
    authored: null,
    inGaps: new Set(),
    activity: quiet,
    ignoreCase: false,
    ...over,
  });

describe("pickOwnFiles", () => {
  it("undoes every change, also a command's, when no other chat worked there", () => {
    assert.deepEqual(pick({}), { undo: ["a.js", "b.js"], left: [] });
  });

  it("with another chat at work, undoes only what this chat named", () => {
    const activity = { mine: ["a.js"], others: [], othersWorked: true };
    assert.deepEqual(pick({ activity }), { undo: ["a.js"], left: ["b.js"] });
  });

  it("leaves a file both edited, and says nothing about one that is only the other's", () => {
    const activity = { mine: ["a.js"], others: ["a.js", "b.js"], othersWorked: true };
    assert.deepEqual(pick({ activity }), { undo: [], left: ["a.js"] });
  });

  it("names a file another chat edited when this chat's AI never says what it edits", () => {
    const activity = { mine: [], others: ["a.js"], othersWorked: true };
    assert.deepEqual(pick({ activity }), { undo: [], left: ["a.js", "b.js"] });
  });

  it("never undoes what a pull brought in", () => {
    assert.deepEqual(pick({ authored: new Set(["b.js"]) }), { undo: ["b.js"], left: [] });
  });

  it("matches names on Windows whatever their capitals", () => {
    const activity = { mine: ["A.js"], others: [], othersWorked: true };
    assert.deepEqual(pick({ activity, ignoreCase: true }).undo, ["a.js"]);
  });

  it("leaves a file that also changed between the undone messages", () => {
    assert.deepEqual(pick({ inGaps: new Set(["A.js"]), ignoreCase: true }), {
      undo: ["b.js"],
      left: ["a.js"],
    });
  });

  it("on Windows, leaves a file whose name only changed its capitals", () => {
    const changed = ["App.js", "app.js", "b.js"];
    assert.deepEqual(pick({ changed, ignoreCase: true }), {
      undo: ["b.js"],
      left: ["App.js", "app.js"],
    });
    assert.deepEqual(pick({ changed }).undo, changed);
  });
});
