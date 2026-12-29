/** What `try_page` tells the agent about one screen size, worked out from what the browser said. */
import type { PreviewAutomationSnapshot } from "@t3tools/contracts/previewAutomation";

/** `seenAt` is how wide the agent sees it; the person gets the full picture. */
export const SCREENS = {
  computer: { width: 1280, height: 800, seenAt: 960 },
  /** What a phone shows between its browser's own bars. */
  phone: { width: 390, height: 664, seenAt: 390 },
} as const;
export type Screen = keyof typeof SCREENS;

export const TRY_ACTIONS = ["click", "type", "select", "press", "wait"] as const;

export interface TryStep {
  readonly do: (typeof TRY_ACTIONS)[number];
  readonly on?: string | undefined;
  readonly text?: string | undefined;
}

type Operation =
  | { readonly operation: "click" | "type" | "select" | "waitFor"; readonly input: object }
  | { readonly operation: "press"; readonly input: object };

/** The browser operation for a step, or what the agent left out of it. */
export function operationOf(step: TryStep): Operation | string {
  const { text = "" } = step;
  // Several "Add" buttons are one step to a person, who presses the first.
  const on = step.on === undefined ? undefined : `${step.on} >> nth=0`;
  if (on === undefined && step.do !== "press" && step.do !== "wait") {
    return `"${step.do}" needs "on", the selector to use.`;
  }
  switch (step.do) {
    case "click":
      return { operation: "click", input: { locator: on } };
    case "type":
      return { operation: "type", input: { locator: on, text, clear: true } };
    case "select":
      return { operation: "select", input: { locator: on, values: [text] } };
    case "press":
      return { operation: "press", input: { key: text || "Enter" } };
    case "wait":
      return on === undefined && text === ""
        ? '"wait" needs "on" or "text" to wait for.'
        : {
            operation: "waitFor",
            input: {
              ...(on === undefined ? {} : { locator: on }),
              ...(text === "" ? {} : { text }),
            },
          };
  }
}

/** The step the pictures are taken around: the last one that does something, such as "Pay". */
export const decisiveStep = (steps: ReadonlyArray<TryStep>) =>
  steps.findLastIndex((step) => step.do === "click" || step.do === "press");

const MAX_LINES = 40;
const MAX_ERRORS = 5;

type Look = Pick<
  PreviewAutomationSnapshot,
  "visibleText" | "consoleEntries" | "networkEntries" | "faults"
>;

const linesOf = (look: Look | undefined) =>
  (look?.visibleText ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Everything wrong the browser noticed itself, in the looks taken on the way, and what changed. */
export function noticed(looks: ReadonlyArray<Look>) {
  const last = looks.at(-1);
  const errors = [
    ...(last?.consoleEntries ?? [])
      .filter(({ level }) => level === "error")
      .map(({ text }) => text.slice(0, 200)),
    ...(last?.networkEntries ?? [])
      .filter(({ failed, status, url }) => (failed || (status ?? 0) >= 400) && !/favicon/.test(url))
      .map(({ url, status }) => `${url.slice(0, 160)} did not load (${status ?? "no answer"})`),
  ];
  const before = linesOf(looks.length > 1 ? looks[0] : undefined);
  const after = linesOf(last);
  return {
    faults: [...new Set(looks.flatMap(({ faults }) => faults ?? []))],
    errors: [...new Set(errors)].slice(-MAX_ERRORS),
    textOnlyBefore: before.filter((line) => !after.includes(line)).slice(0, MAX_LINES),
    textAfter: after.slice(0, MAX_LINES),
  };
}
