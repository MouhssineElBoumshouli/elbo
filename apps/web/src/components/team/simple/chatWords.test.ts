import { describe, expect, it } from "vite-plus/test";

import { chatWords } from "./chatWords";

describe("chatWords", () => {
  it("uses the words of the buttons", () => {
    expect(chatWords("Settle thread")).toBe("Mark as done");
    expect(chatWords("Rename thread")).toBe("Rename chat");
    expect(chatWords("Thread ID")).toBe("Chat ID");
  });

  it("leaves the chat's own title as it is", () => {
    expect(chatWords('Delete thread "Fix the thread pool"?')).toBe(
      'Delete chat "Fix the thread pool"?',
    );
  });

  it("changes every line of a question", () => {
    expect(
      chatWords(
        'Delete thread "A"?\nThis permanently clears conversation history for this thread.',
      ),
    ).toBe('Delete chat "A"?\nThis permanently clears conversation history for this chat.');
  });
});
