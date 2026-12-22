import { describe, expect, it } from "vite-plus/test";

import { filesFirst } from "./filesFirst";

const entries = [{ path: "docs/old-app.md" }, { path: "src/app.js" }, { path: "README.md" }];

describe("filesFirst", () => {
  it("puts files whose name starts with the typed text first, whatever the case", () => {
    expect(filesFirst(entries, "App").first).toEqual([{ path: "src/app.js" }]);
    expect(filesFirst(entries, "read").first).toEqual([{ path: "README.md" }]);
    expect(filesFirst(entries, "app").rest).toHaveLength(2);
  });

  it("changes nothing before anything is typed", () => {
    expect(filesFirst(entries, " ")).toEqual({ first: [], rest: entries });
  });
});
