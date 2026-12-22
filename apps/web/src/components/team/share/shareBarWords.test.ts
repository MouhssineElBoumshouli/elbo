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
});
