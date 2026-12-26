import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { buildNewThreadLink, promptLinkAppPath } from "@t3tools/shared/promptLinks";
import { hostedThreadLink } from "@t3tools/shared/threadLinks";
import { expect, it } from "vite-plus/test";

import { elboAppLink } from "./appLinks";

const chat = { environmentId: EnvironmentId.make("pc-1"), threadId: ThreadId.make("chat-1") };

it("opens a chat or a prompt in Elbo, never through T3's site", () => {
  for (const link of [hostedThreadLink(chat), buildNewThreadLink({ prompt: "My plan & more" })]) {
    const own = elboAppLink(link);
    expect(own).not.toContain("t3.codes");
    expect(own).not.toMatch(/^https?:/u);
    expect(promptLinkAppPath(own)).toBe(promptLinkAppPath(link));
  }
});

it("leaves other links alone", () => {
  const pullRequest = "https://github.com/acme/app/pull/3";
  expect(elboAppLink(pullRequest)).toBe(pullRequest);
});
