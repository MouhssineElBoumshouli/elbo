import { describe, expect, it } from "vite-plus/test";

import { cardItems, checkReportProblem, readCheckReport, type CheckItem } from "./checkReport.ts";
import { checkReportFromToolItem } from "./toolOutput.ts";

const works = { what: "Order button", result: "works", picture: "/shots/a.png" } as const;
const taken = (path: string) =>
  path.startsWith("/shots/") ? { screenWidth: path.includes("phone") ? 390 : 1280 } : undefined;

describe("readCheckReport", () => {
  it("reads a report and leaves out empty notes", () => {
    expect(readCheckReport({ items: [{ ...works, note: " " }] })).toEqual({ items: [works] });
  });

  it("refuses the whole report when one line is unreadable", () => {
    expect(readCheckReport({ items: [works, { what: "Total", result: "maybe" }] })).toBeUndefined();
    expect(readCheckReport({ items: [] })).toBeUndefined();
  });
});

describe("cardItems", () => {
  const phone = { what: "Ordering on a phone", result: "works", picture: "/shots/b.png" } as const;

  it("adds the phone line", () => {
    expect(cardItems([works], phone)).toEqual([works, phone]);
  });

  it("says it once when the items already have it, but never hides a different result", () => {
    const listed = { ...phone, what: "ordering on a phone " };
    expect(cardItems([works, listed], phone)).toEqual([works, listed]);
    const broken = { ...phone, result: "broken" } as const;
    expect(cardItems([listed], broken)).toEqual([listed, broken]);
  });
});

describe("checkReportProblem", () => {
  const phone = { what: "On a phone", result: "works", picture: "/shots/phone.png" } as const;
  const report = (items: ReadonlyArray<CheckItem>, onPhone: CheckItem = phone) => ({
    items,
    phone: onPhone,
  });

  it("accepts what was seen working and what was honestly left out", () => {
    const left = { what: "Card payment", result: "not_checked" } as const;
    expect(checkReportProblem(report([works, left]), taken)).toBeNull();
    expect(
      checkReportProblem(report([works], { what: "Phone", result: "not_checked" }), taken),
    ).toBeNull();
  });

  it("refuses 'works' without a picture", () => {
    const claim = { what: "Total", result: "works" } as const;
    expect(checkReportProblem(report([claim]), taken)).toContain("has no picture");
  });

  it("refuses a picture the browser did not take", () => {
    const own = { ...works, picture: "/tmp/mine.png" };
    expect(checkReportProblem(report([own]), taken)).toContain("was not taken by");
  });

  it("refuses a wide picture as proof for a phone", () => {
    const wide = { ...phone, picture: works.picture };
    expect(checkReportProblem(report([works], wide), taken)).toContain("1280 wide");
  });

  it("refuses a picture from before the last change, for 'works' only", () => {
    const facts = () => ({ screenWidth: 390, takenAt: 1_000 });
    const change = { file: "js/order.js", at: 2_000 };
    expect(checkReportProblem(report([works]), facts, change)).toContain("js/order.js changed");
    expect(checkReportProblem(report([works]), facts, { ...change, at: 900 })).toBeNull();
    const left = { what: "Total", result: "not_checked" } as const;
    expect(checkReportProblem(report([left], left), facts, change)).toBeNull();
  });

  it("asks once to fix a fault the picture shows, then accepts a report that admits it", () => {
    const faults = ['"Thank you" cannot be read.'];
    const asked = () => ({ screenWidth: 390, faults, askedToFix: true });
    const admitted = report([works, { what: "Thank-you message", result: "broken" }]);
    expect(checkReportProblem(admitted, () => ({ screenWidth: 390, faults }))).toContain(
      "Thank you",
    );
    expect(checkReportProblem(report([works]), asked)).toContain("Thank you");
    expect(checkReportProblem(admitted, asked)).toBeNull();
  });
});

describe("checkReportFromToolItem", () => {
  const output = { structuredContent: { checkReport: { items: [works] }, message: "Shown." } };

  it("reads the card from the tool's result under each provider's tool name", () => {
    for (const toolName of ["check_report", "mcp__t3-code__check_report"]) {
      expect(checkReportFromToolItem({ toolName, output })).toEqual({ items: [works] });
    }
  });

  it("draws no card for a refused report or another tool", () => {
    const refused = { ...output, isError: true };
    expect(checkReportFromToolItem({ toolName: "check_report", output: refused })).toBeUndefined();
    expect(checkReportFromToolItem({ toolName: "html_render", output })).toBeUndefined();
  });
});
