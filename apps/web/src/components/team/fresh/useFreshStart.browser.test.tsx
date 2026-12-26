import "~/index.css";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Cause from "effect/Cause";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import type { ReactElement } from "react";

import { render } from "../../../../test/render";

const mocks = vi.hoisted(() => ({
  writeNote: vi.fn(),
  startTurn: vi.fn(),
  share: { _tag: "Nothing" } as { _tag: string } | null,
}));
vi.mock("~/state/teamPlanning", () => ({ teamPlanning: { writeFreshNote: {} } }));
vi.mock("~/state/teamShare", () => ({ teamShareStage: () => ({}) }));
vi.mock("~/state/query", () => ({
  useEnvironmentQuery: (atom: unknown) => ({
    data: atom === null ? null : mocks.share,
    error: null,
  }),
}));
vi.mock("~/state/threads", () => ({ threadEnvironment: { startTurn: {} } }));
vi.mock("~/state/use-atom-command", () => ({ useAtomCommand: () => mocks.writeNote }));
vi.mock("~/state/use-orchestration-command", () => ({
  useOrchestrationCommand: () => mocks.startTurn,
}));

import { AppAtomRegistryProvider } from "~/rpc/atomRegistry";
import { ComposerBannerStack } from "../../chat/ComposerBannerStack";
import { useFreshStart } from "./useFreshStart";

const NOW = "2026-12-24T10:10:00.000Z";

interface ChatProps {
  readonly id: string;
  readonly tokens: number;
  readonly busy?: boolean;
  readonly run?: string;
}

const Chat = (props: ChatProps) => (
  <AppAtomRegistryProvider>
    <ChatBody {...props} />
  </AppAtomRegistryProvider>
);

function ChatBody(props: ChatProps) {
  const { item, dialog } = useFreshStart({
    threadRef: { environmentId: EnvironmentId.make("local"), threadId: ThreadId.make(props.id) },
    threadKey: props.id,
    size: { usedTokens: props.tokens, maxTokens: 1_000_000, updatedAt: NOW },
    available: props.busy !== true,
    runKey: props.run ?? "run-1",
    runtimeMode: "full-access",
    readModelSelection: () => undefined,
    nowMs: Date.parse(NOW),
  });
  return (
    <>
      <ComposerBannerStack items={item === null ? [] : [item]} />
      {dialog}
    </>
  );
}

const offer = () => page.getByRole("button", { name: "Fresh start" });

const show = (chat: ReactElement) => {
  mocks.share = { _tag: "Nothing" };
  mocks.writeNote.mockClear();
  mocks.startTurn.mockClear();
  return render(chat);
};

it("goes on in the same chat, in a new session, from the note the person corrected", async () => {
  mocks.writeNote.mockResolvedValue(AsyncResult.success({ note: "Goal: a shop.", quoted: false }));
  mocks.startTurn.mockResolvedValue(AsyncResult.success({}));
  await using _chat = await show(<Chat id="a" tokens={150_000} />);
  await userEvent.click(offer());
  const note = page.getByRole("textbox");
  await expect.element(note).toHaveValue("Goal: a shop.");
  await userEvent.fill(note, "Goal: a blue shop.");
  await userEvent.click(page.getByRole("button", { name: "Continue from this note" }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  const sent = mocks.startTurn.mock.calls[0]?.[0].input;
  expect(sent).toMatchObject({ threadId: "a", freshContext: true, dispatchMode: "start" });
  expect(sent.message.text).toContain("Goal: a blue shop.");
});

it("keeps the corrected note when the start fails", async () => {
  mocks.writeNote.mockResolvedValue(AsyncResult.success({ note: "Goal: a shop.", quoted: true }));
  mocks.startTurn.mockResolvedValue(AsyncResult.failure(Cause.fail(new Error("No connection."))));
  await using _chat = await show(<Chat id="b" tokens={150_000} />);
  await userEvent.click(offer());
  await expect.element(page.getByText("No AI could write the note")).toBeVisible();
  await userEvent.fill(page.getByRole("textbox"), "My own note");
  await userEvent.click(page.getByRole("button", { name: "Continue from this note" }));
  await expect.element(page.getByRole("alert").filter({ hasText: "No connection." })).toBeVisible();
  await expect.element(page.getByRole("textbox")).toHaveValue("My own note");
});

it("stays quiet after Not now until the chat has grown a lot", async () => {
  await using chat = await show(<Chat id="c" tokens={130_000} />);
  await userEvent.click(page.getByRole("button", { name: "Not now" }));
  await expect.element(offer()).not.toBeInTheDocument();
  await chat.rerender(<Chat id="c" tokens={150_000} />);
  await expect.element(offer()).not.toBeInTheDocument();
  await chat.rerender(<Chat id="c" tokens={200_000} />);
  await expect.element(offer()).toBeVisible();
});

it("keeps the corrected note when the person looks at another chat, or closes the window", async () => {
  mocks.writeNote.mockResolvedValue(AsyncResult.success({ note: "Goal: a shop.", quoted: false }));
  await using chat = await show(<Chat id="e" tokens={150_000} />);
  await userEvent.click(offer());
  await userEvent.fill(page.getByRole("textbox"), "My correction");
  await chat.rerender(<Chat id="other" tokens={10_000} />);
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await chat.rerender(<Chat id="e" tokens={150_000} />);
  await expect.element(page.getByRole("textbox")).toHaveValue("My correction");
  await userEvent.click(page.getByRole("button", { name: "Cancel" }));
  await userEvent.click(offer());
  await expect.element(page.getByRole("textbox")).toHaveValue("My correction");
  expect(mocks.writeNote).toHaveBeenCalledTimes(1);
});

it("waits for the AI, then says the note is behind and writes it again when asked", async () => {
  mocks.writeNote
    .mockResolvedValueOnce(AsyncResult.success({ note: "Old note", quoted: false }))
    .mockResolvedValueOnce(AsyncResult.success({ note: "New note", quoted: false }));
  await using chat = await show(<Chat id="f" tokens={150_000} />);
  await userEvent.click(offer());
  await expect.element(page.getByRole("textbox")).toHaveValue("Old note");
  await chat.rerender(<Chat id="f" tokens={150_000} run="run-2" busy />);
  const go = page.getByRole("button", { name: "Continue from this note" });
  await expect.element(go).toBeDisabled();
  await chat.rerender(<Chat id="f" tokens={150_000} run="run-2" />);
  await expect
    .element(page.getByText("The chat went on after this note was written"))
    .toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Write it again" }));
  await expect.element(page.getByRole("textbox")).toHaveValue("New note");
  await expect.element(go).toBeEnabled();
});

it("starts once, however fast the button is pressed", async () => {
  mocks.writeNote.mockResolvedValue(AsyncResult.success({ note: "Goal: a shop.", quoted: false }));
  mocks.startTurn.mockReturnValue(new Promise(() => {}));
  await using _chat = await show(<Chat id="g" tokens={150_000} />);
  await userEvent.click(offer());
  const go = page.getByRole("button", { name: "Continue from this note" });
  await expect.element(go).toBeEnabled();
  const button = go.element() as HTMLButtonElement;
  button.click();
  button.click();
  await expect.element(page.getByText("Starting…")).toBeVisible();
  expect(mocks.startTurn).toHaveBeenCalledTimes(1);
});

it("is not offered while the AI works, before Share is known, or while two people's work is being put together", async () => {
  await using chat = await show(<Chat id="d" tokens={150_000} busy />);
  await expect.element(offer()).not.toBeInTheDocument();
  mocks.share = null;
  await chat.rerender(<Chat id="d" tokens={150_000} />);
  await expect.element(offer()).not.toBeInTheDocument();
  mocks.share = { _tag: "Fitting" };
  await chat.rerender(<Chat id="d" tokens={150_000} />);
  await expect.element(offer()).not.toBeInTheDocument();
});
