import { describe, expect, it } from "vite-plus/test";

import { deriveThreadTitleSeed } from "./threadTitle.ts";

const title = (text: string) => deriveThreadTitleSeed({ text, attachments: [] });

describe("deriveThreadTitleSeed", () => {
  it("shows bold and code words without their marks", () => {
    expect(title("make it **big** and use `app.js`")).toBe("make it big and use app.js");
  });

  it("keeps stars and backticks that mark nothing", () => {
    expect(title("what is 2 ** 3 ** 2")).toBe("what is 2 ** 3 ** 2");
    expect(title("the ` key")).toBe("the ` key");
  });
});
