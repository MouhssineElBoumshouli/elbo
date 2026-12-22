import { assert, describe, it } from "@effect/vitest";

import { droppedLines } from "./droppedLines.ts";

const before = ".card {\n  padding: 10px;\n}\n";
const theirs = ".card {\n  padding: 33px; border: 0;\n}\n";

describe("droppedLines", () => {
  it("names a line whose change did not survive", () => {
    assert.deepEqual(
      droppedLines({ before, theirs, combined: ".card {\n  padding: 20px; margin: 1px;\n}\n" }),
      ["padding: 33px; border: 0;"],
    );
  });

  it("is quiet when both changes ended up in one line", () => {
    assert.deepEqual(
      droppedLines({
        before,
        theirs,
        combined: ".card {\n  padding: 33px; margin: 1px; border: 0;\n}\n",
      }),
      [],
    );
  });

  it("is quiet when their line only moved or was written differently", () => {
    assert.deepEqual(
      droppedLines({
        before: "a()\nb()\n",
        theirs: "a()\nsave(x)\nb()\n",
        combined: "a()\nb()\nif (y) save( x )\n",
      }),
      [],
    );
  });

  it("does not blame the combined version for what others deleted", () => {
    assert.deepEqual(droppedLines({ before: "a\nb\n", theirs: "a\n", combined: "a\nb\nc\n" }), []);
  });
});
