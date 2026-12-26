import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import type { TeamChatCopyMessage } from "@t3tools/contracts/teamChatCopy";
import { TEAM_FRESH_NOTE_MAX_CHARS } from "@t3tools/contracts/teamFreshChat";
import { freshStartMessage } from "@t3tools/shared/teamFreshMessage";
import { assert, describe, it } from "vite-plus/test";

import {
  changedFiles,
  clipMiddle,
  type FreshNoteReply,
  noteFromReply,
  noteInput,
  notePrompt,
  noteSource,
  quotedNote,
} from "./freshNote.ts";

const said = (role: "user" | "assistant", text: string) =>
  ({
    type: role === "user" ? "user_message" : "assistant_message",
    text,
  }) as unknown as OrchestrationV2TurnItem;
const changed = (fileName: string) =>
  ({ type: "file_change", status: "completed", fileName }) as unknown as OrchestrationV2TurnItem;

const EMPTY: FreshNoteReply = {
  goal: "",
  now: "",
  done: [],
  left: [],
  decisions: [],
  failed: [],
  files: [],
};

describe("what the note writer reads", () => {
  it("keeps the first request and the newest messages of a very long chat, in order", () => {
    const messages: ReadonlyArray<TeamChatCopyMessage> = [
      { role: "user", text: "Build a shop page." },
      ...Array.from({ length: 100 }, (_, index) => [
        { role: "user" as const, text: `ask ${index} ${"u".repeat(1_500)}` },
        { role: "assistant" as const, text: `answer ${index} ${"a".repeat(3_000)}` },
      ]).flat(),
    ];
    const source = noteSource(messages);
    assert.isTrue(source.truncated);
    assert.equal(source.messages[0]?.text, "Build a shop page.");
    assert.match(source.messages.at(-1)?.text ?? "", /^answer 99 /);
    assert.isBelow(
      source.messages.reduce((sum, message) => sum + message.text.length, 0),
      100_001,
    );
    const asks = source.messages.filter((message) => message.text.startsWith("ask "));
    const numbers = asks.map((message) => Number(message.text.split(" ")[1]));
    assert.deepEqual(
      numbers,
      numbers.toSorted((a, b) => a - b),
    );
    assert.equal(numbers.at(-1), 99);
  });

  it("does not let long AI answers push out the person's own words", () => {
    const messages: ReadonlyArray<TeamChatCopyMessage> = [
      { role: "user", text: "Use blue, never red." },
      ...Array.from({ length: 60 }, () => ({
        role: "assistant" as const,
        text: "a".repeat(4_000),
      })),
      { role: "user", text: "Now the footer." },
    ];
    const words = noteSource(messages).messages.filter((message) => message.role === "user");
    assert.deepEqual(
      words.map((message) => message.text),
      ["Use blue, never red.", "Now the footer."],
    );
  });

  it("keeps both ends of one long text", () => {
    const clipped = clipMiddle(`start${"x".repeat(5_000)}end`, 100);
    assert.match(clipped, /^start/);
    assert.match(clipped, /end$/);
    assert.isBelow(clipped.length, 120);
  });

  it("counts what the person picked on a question card as their words", () => {
    const picked = {
      type: "user_input_request",
      questionAnswer: { questionTextById: { q1: "Which color?" }, answers: { q1: "Blue" } },
    } as unknown as OrchestrationV2TurnItem;
    assert.include(notePrompt(noteInput("Shop", [picked])), "User: Which color?: Blue");
  });

  it("keeps what follows a plain /clear, with no note", () => {
    const input = noteInput("Shop", [
      said("user", "Something older."),
      {
        type: "user_message",
        freshContext: true,
        text: "New topic.",
      } as unknown as OrchestrationV2TurnItem,
    ]);
    assert.isNull(input.earlierNote);
    assert.include(notePrompt(input), "User: New topic.");
    assert.notInclude(notePrompt(input), "Something older.");
  });

  it("names each changed file once, the latest first", () => {
    assert.deepEqual(changedFiles([changed("a.ts"), changed("b.ts"), changed("a.ts")]), [
      "a.ts",
      "b.ts",
    ]);
  });

  it("names every file of one edit, and none of an edit that did not happen", () => {
    const edit = (item: object) => ({ type: "file_change", ...item }) as OrchestrationV2TurnItem;
    assert.deepEqual(
      changedFiles([
        edit({
          status: "completed",
          fileName: "a.ts",
          changes: [{ path: "a.ts" }, { path: "b.ts" }],
        }),
        edit({ status: "failed", fileName: "c.ts" }),
      ]).toSorted(),
      ["a.ts", "b.ts"],
    );
  });

  it("does not take another agent's words for the person's, and keeps a plan and a picture", () => {
    const prompt = notePrompt(
      noteInput("Shop", [
        { type: "user_message", createdBy: "agent", text: "Review done." },
        { type: "proposed_plan", markdown: "1. Add a cart" },
        { type: "user_message", createdBy: "user", text: "", attachments: [{}] },
      ] as unknown as ReadonlyArray<OrchestrationV2TurnItem>),
    );
    assert.include(prompt, "AI: Review done.");
    assert.include(prompt, "AI: Plan:\n1. Add a cart");
    assert.include(prompt, "User: (sent a picture");
  });

  it("reads past a scheduled task that ran in a session of its own", () => {
    const task = { runId: "run-9", freshContext: true, scheduledTaskId: "task-1" };
    const prompt = notePrompt(
      noteInput("Shop", [
        said("user", "Prices in DH."),
        { type: "user_message", text: "Daily check.", ...task },
        { type: "assistant_message", text: "All fine.", runId: "run-9" },
        said("user", "Add a cart."),
      ] as unknown as ReadonlyArray<OrchestrationV2TurnItem>),
    );
    assert.include(prompt, "Prices in DH.");
    assert.notInclude(prompt, "Daily check.");
    assert.notInclude(prompt, "All fine.");
  });

  it("keeps the note of a fresh start that never got an answer", () => {
    const input = noteInput("Shop", [
      {
        type: "user_message",
        freshContext: true,
        text: freshStartMessage("Goal: a shop.", "thread-1"),
      },
    ] as unknown as ReadonlyArray<OrchestrationV2TurnItem>);
    assert.equal(quotedNote(input), "Goal: a shop.");
  });

  it("starts from the last fresh start, and keeps its note", () => {
    const fresh = (text: string) =>
      ({ type: "user_message", freshContext: true, text }) as unknown as OrchestrationV2TurnItem;
    const input = noteInput("Shop", [
      said("user", "Something older."),
      fresh(freshStartMessage("Goal: a shop for the club.", "thread-1")),
      said("user", "Add a cart."),
    ]);
    const prompt = notePrompt(input);
    assert.notInclude(prompt, "Something older.");
    assert.include(prompt, "Goal: a shop for the club.");
    assert.include(prompt, "User: Add a cart.");
  });
});

describe("the note", () => {
  it("adds changed files the writer did not mention", () => {
    const note = noteFromReply({ ...EMPTY, goal: "A shop.", files: ["index.html: the page"] }, [
      "src/index.html",
      "src/cart.ts",
    ]);
    assert.include(note ?? "", "Also changed:\n- src/cart.ts");
    assert.notInclude(note ?? "", "src/index.html");
  });

  it("leaves out empty parts", () => {
    assert.equal(
      noteFromReply({ ...EMPTY, goal: "A shop page.", left: ["Add a cart", " "] }),
      "Goal: A shop page.\n\nStill to do:\n- Add a cart",
    );
    assert.isNull(noteFromReply(EMPTY));
  });

  it("never grows past its limit", () => {
    const note = noteFromReply({
      ...EMPTY,
      done: Array.from({ length: 900 }, () => "x".repeat(50)),
    });
    assert.equal(note?.length, TEAM_FRESH_NOTE_MAX_CHARS);
  });

  it("quotes the first request and the last messages when no AI can write it", () => {
    const items = [
      said("user", "Build a shop page."),
      ...Array.from({ length: 10 }, (_, index) => said("assistant", `step ${index}`)),
    ];
    const note = quotedNote({ title: "Shop", items, earlierNote: "e".repeat(9_000) }) ?? "";
    assert.include(note, "First request:\nUser: Build a shop page.");
    assert.include(note, "AI: step 9");
    assert.notInclude(note, "AI: step 3");
    assert.isAtMost(note.length, TEAM_FRESH_NOTE_MAX_CHARS);
    assert.isNull(quotedNote({ title: "Shop", items: [], earlierNote: null }));
  });
});
