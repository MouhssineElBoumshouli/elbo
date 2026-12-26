import { mSource as m } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import { addEnvironmentErrorWords } from "./addEnvironmentErrorWords";

describe("addEnvironmentErrorWords", () => {
  it("says the computer was not reached when the network fails", () => {
    expect(addEnvironmentErrorWords({ reason: "network" }, m)).toContain("Could not reach");
  });

  it("blames the code when the other computer refuses it", () => {
    expect(addEnvironmentErrorWords({ reason: "authentication" }, m)).toContain("code");
  });

  it("leaves other failures to their own words", () => {
    expect(addEnvironmentErrorWords({ reason: "unsupported" }, m)).toBeNull();
    expect(addEnvironmentErrorWords(new Error("x"), m)).toBeNull();
  });
});
