import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { describe, expect, it } from "vite-plus/test";
import type { Locator } from "vite-plus/test/browser";

import "~/index.css";
import { render } from "../../../test/render";
import { ContextHandoffCard } from "./ContextHandoffCard";

async function textOf(locator: Locator): Promise<string> {
  await expect.element(locator).toBeVisible();
  return locator.element().textContent ?? "";
}

const from = [{ agent: "Antigravity", model: "Gemini 3 Pro" }];
const to = { agent: "Codex", model: "GPT-5.5" };
const stats = {
  fromProviderInstanceId: ProviderInstanceId.make("antigravity"),
  toProviderInstanceId: ProviderInstanceId.make("codex"),
  selectedItems: 14,
  omittedItems: 6,
  summaryBytes: 12_800,
  estimatedTokens: 3_200,
  budgetTokens: 32_000,
};

describe("ContextHandoffCard", () => {
  it("summarizes the handoff on one line and opens to its details and text", async () => {
    await using screen = await render(
      <ContextHandoffCard
        from={from}
        to={to}
        strategy="delta_since_target_last_seen"
        coveredRunOrdinals={{ from: 3, to: 7 }}
        stats={stats}
        summaryText={"User: ship the card\nAssistant: done"}
      />,
      { router: false },
    );

    const toggle = screen.getByRole("button", { name: /Context handoff/ });
    expect(await textOf(toggle)).toContain(
      "Antigravity → Codex · 14 items carried, 6 omitted · ≈3.2k tokens",
    );
    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.container.querySelector("[role=region]")).toBeNull();

    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    const details = screen.getByRole("region", { name: "Context handoff details" });
    expect(await textOf(details)).toContain("Antigravity · Gemini 3 Pro");
    expect(await textOf(details)).toContain("Codex · GPT-5.5");
    expect(await textOf(details)).toContain("turns 3 to 7");
    expect(await textOf(details)).toContain("14 carried · 6 omitted");
    expect(await textOf(details)).toContain("≈3.2k of 32k budget");
    await expect
      .element(screen.getByRole("meter", { name: "Items" }))
      .toHaveAttribute("aria-valuenow", "70");
    await expect
      .element(screen.getByRole("meter", { name: "Tokens" }))
      .toHaveAttribute("aria-valuenow", "10");

    expect(screen.container.querySelector("[data-context-handoff-text]")).toBeNull();
    await screen.getByRole("button", { name: "Show handoff text" }).click();
    const text = screen.container.querySelector("[data-context-handoff-text]");
    expect(text?.textContent).toBe("User: ship the card\nAssistant: done");
    await screen.getByRole("button", { name: "Hide handoff text" }).click();
    expect(screen.container.querySelector("[data-context-handoff-text]")).toBeNull();
  });

  it("falls back gracefully for a handoff recorded without stats or text", async () => {
    await using screen = await render(
      <ContextHandoffCard from={from} to={to} strategy="full_thread_summary" summaryText={null} />,
      { router: false },
    );

    const toggle = screen.getByRole("button", { name: /Context handoff/ });
    expect(await textOf(toggle)).toContain("Antigravity → Codex");
    expect(toggle.element().textContent).not.toContain("carried");

    await toggle.click();
    const details = screen.getByRole("region", { name: "Context handoff details" });
    expect(await textOf(details)).toContain("Handoff details are not available for this handoff.");
    expect(await textOf(details)).toContain("Handoff text is not available in this view.");
    expect(screen.container.querySelector("[role=meter]")).toBeNull();
    await expect
      .element(screen.getByRole("button", { name: "Show handoff text" }))
      .not.toBeInTheDocument();
  });

  it("shows the token estimate without a bar when the handoff had no budget", async () => {
    const { budgetTokens: _budget, ...unbudgeted } = stats;
    await using screen = await render(
      <ContextHandoffCard
        from={[]}
        to={to}
        strategy="manual_context"
        stats={{ ...unbudgeted, selectedItems: 1, omittedItems: 0 }}
        summaryText={null}
        defaultOpen
      />,
      { router: false },
    );

    expect(await textOf(screen.getByRole("button", { name: /Context handoff/ }))).toContain(
      "Codex · 1 item carried · ≈3.2k tokens",
    );
    const details = screen.getByRole("region", { name: "Context handoff details" });
    expect(await textOf(details)).toContain("Imported history");
    expect(await textOf(details)).toContain("Imported thread history");
    await expect.element(screen.getByRole("meter", { name: "Items" })).toBeVisible();
    await expect.element(screen.getByRole("meter", { name: "Tokens" })).not.toBeInTheDocument();
  });
});
