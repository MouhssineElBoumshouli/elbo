import { describe, expect, it } from "vite-plus/test";

import { shareBarWords, sharedByWords } from "./shareBarWords";

describe("share bar words", () => {
  it("names who else shared", () => {
    expect(sharedByWords(["Sara"])).toBe("Sara");
    expect(sharedByWords(["Sara", "Yassin"])).toBe("Sara and Yassin");
    expect(sharedByWords(["Sara", "Yassin", "Lina"])).toBe("Sara, Yassin and 1 other");
    expect(sharedByWords([])).toBe("your other chat");
  });

  it("says nothing without a change, and never asks for a look at an unfinished one", () => {
    expect(shareBarWords({ _tag: "Nothing" })).toBeNull();
    expect(shareBarWords({ _tag: "QuickLook", others: ["Sara"], finished: false })?.title).toBe(
      "The AI stopped before it was done",
    );
  });

  it("says when only this chat's version of a file is left", () => {
    const view = { _tag: "QuickLook", others: ["Sara"], finished: true } as const;
    expect(shareBarWords(view)?.detail).toContain("now includes the work of Sara");
    expect(shareBarWords({ ...view, replaced: ["app.js"] })?.detail).toBe(
      "In app.js, your version replaces the one from Sara. If theirs should stay too, tell the AI.",
    );
    expect(
      shareBarWords({ ...view, dropped: [{ file: "style.css", line: "border: 0;" }] })?.detail,
    ).toBe(
      "In style.css, this from Sara is not there as they wrote it: “border: 0;”. If it should stay, tell the AI.",
    );
    expect(shareBarWords({ ...view, lost: ["app.js"] })?.title).toBe("The work of Sara is missing");
  });
});
