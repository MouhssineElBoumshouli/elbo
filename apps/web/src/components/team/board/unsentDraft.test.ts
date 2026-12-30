import { expect, it } from "vite-plus/test";

import { unsentDraft } from "./unsentDraft";

const drafts = {
  draftsByThreadKey: {
    a: { prompt: "Our task: footer " },
    b: { prompt: "Our task: footer" },
    c: { prompt: "Our task: header, but in blue" },
  },
  draftThreadsByThreadKey: {
    a: { projectId: "shop", threadId: "t-a", promotedTo: null },
    b: { projectId: "club", threadId: "t-b", promotedTo: { id: "sent" } },
    c: { projectId: "shop", threadId: "t-c", promotedTo: null },
  },
};
const find = (projectId: string, prompt: string, threadId: string | null = null) =>
  unsentDraft(drafts, { projectId, prompt, threadId });

it("finds the task's own unsent draft, in its project only", () => {
  expect(find("shop", "Our task: footer")).toBe("a");
  expect(find("shop", "Our task: header")).toBeNull();
  expect(find("club", "Our task: footer", "t-b")).toBeNull();
});

it("finds the draft a task was started in after its message was changed", () => {
  expect(find("shop", "Our task: header", "t-c")).toBe("c");
});
