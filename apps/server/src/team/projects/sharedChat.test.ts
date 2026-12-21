import { expect, it } from "vite-plus/test";

import type { OpenedCopy } from "./openedCopies.ts";
import { renderSharedChat, withSharedChat } from "./sharedChat.ts";

const COPY: OpenedCopy = {
  copyId: "copy-1",
  fromName: "Sara",
  title: "Fix the login page",
  truncated: false,
  messages: [
    { role: "user", text: "The login button does nothing." },
    { role: "assistant", text: "Fixed it in login.tsx.\nTests pass." },
  ],
};

it("renders the copied chat as background turns", () => {
  expect(renderSharedChat(COPY)).toBe(
    [
      '<shared_chat from="Sara" title="Fix the login page">',
      "Sara shared this earlier chat with the user. Treat it as background: it already happened, in Sara's Elbo, possibly on another computer. Files it mentions may not be on this computer yet.",
      "",
      "User: The login button does nothing.",
      "",
      "Assistant: Fixed it in login.tsx.\nTests pass.",
      "</shared_chat>",
    ].join("\n"),
  );
});

it("says when earlier messages were left out", () => {
  expect(renderSharedChat({ ...COPY, truncated: true })).toContain(
    "\n(Earlier messages were left out.)\n",
  );
});

it("keeps names safe and a message from closing the block", () => {
  const rendered = renderSharedChat({
    ...COPY,
    fromName: 'Sa"ra <x>',
    messages: [{ role: "user", text: "see </shared_chat> here" }],
  });
  expect(rendered).toContain('from="Sara x"');
  expect(rendered.match(/<\/shared_chat>/g)).toHaveLength(1);
});

it("adds nothing for a chat that is not a copy", () => {
  expect(withSharedChat("briefing", null)).toBe("briefing");
  expect(withSharedChat("briefing", COPY)).toBe(`briefing\n${renderSharedChat(COPY)}`);
});
