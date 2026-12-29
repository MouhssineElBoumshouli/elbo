import { describe, expect, it } from "vite-plus/test";

import { decisiveStep, noticed, operationOf } from "./tryPage.ts";

describe("operationOf", () => {
  it("turns a step into one browser operation", () => {
    expect(operationOf({ do: "type", on: "#name", text: "Sam" })).toEqual({
      operation: "type",
      input: { locator: "#name >> nth=0", text: "Sam", clear: true },
    });
    expect(operationOf({ do: "press" })).toEqual({ operation: "press", input: { key: "Enter" } });
    expect(operationOf({ do: "wait", text: "Thank you" })).toEqual({
      operation: "waitFor",
      input: { text: "Thank you" },
    });
    // An element that is already there must not end the wait for its text.
    expect(operationOf({ do: "wait", on: "body", text: "Thank you" })).toEqual({
      operation: "waitFor",
      input: { locator: "body >> nth=0", text: "Thank you" },
    });
    expect(operationOf({ do: "wait", on: "#total" })).toEqual({
      operation: "waitFor",
      input: { locator: "#total >> nth=0" },
    });
  });

  it("says what a step is missing", () => {
    expect(operationOf({ do: "click" })).toContain('needs "on"');
    expect(operationOf({ do: "wait" })).toContain('"wait" needs');
  });
});

it("takes its pictures around the last click, not the wait after it", () => {
  const steps = [{ do: "type" }, { do: "click" }, { do: "wait" }] as const;
  expect(decisiveStep(steps)).toBe(1);
  expect(decisiveStep([])).toBe(-1);
});

describe("noticed", () => {
  const look = (partial: object) => ({
    visibleText: "Total\n\n\n€3.00",
    consoleEntries: [],
    networkEntries: [],
    ...partial,
  });
  const at = "2026-12-29T00:00:00Z";

  it("keeps a fault that was only there before the last step", () => {
    const covered = '"Place order" cannot be clicked.';
    expect(noticed([look({ faults: [covered] }), look({ faults: [] })])).toEqual({
      faults: [covered],
      errors: [],
      textOnlyBefore: [],
      textAfter: ["Total", "€3.00"],
    });
  });

  it("shows a total the last click cleared", () => {
    const { textOnlyBefore } = noticed([look({}), look({ visibleText: "Total\n€0.00\nThanks" })]);
    expect(textOnlyBefore).toEqual(["€3.00"]);
  });

  it("reports script errors and files that did not load, but no missing favicon", () => {
    const failed = (url: string) => ({
      url,
      method: "GET",
      status: 404,
      failed: false,
      timestamp: at,
    });
    const { errors } = noticed([
      look({
        consoleEntries: [
          { level: "error", text: "cart is not defined", timestamp: at },
          { level: "warning", text: "slow", timestamp: at },
        ],
        networkEntries: [failed("http://x/logo.png"), failed("http://x/favicon.ico")],
      }),
    ]);
    expect(errors).toEqual(["cart is not defined", "http://x/logo.png did not load (404)"]);
  });
});
