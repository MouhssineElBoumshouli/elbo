import { expect, it } from "vite-plus/test";

import { unsentDraft } from "./unsentDraft";

const drafts = {
  draftsByThreadKey: { a: { prompt: "Our task: footer " }, b: { prompt: "Our task: footer" } },
  draftThreadsByThreadKey: {
    a: { projectId: "shop", promotedTo: null },
    b: { projectId: "club", promotedTo: { id: "sent" } },
  },
};

it("finds the task's own unsent draft, in its project only", () => {
  expect(unsentDraft(drafts, "shop", "Our task: footer")).toBe("a");
  expect(unsentDraft(drafts, "shop", "Our task: header")).toBeNull();
  expect(unsentDraft(drafts, "club", "Our task: footer")).toBeNull();
});
