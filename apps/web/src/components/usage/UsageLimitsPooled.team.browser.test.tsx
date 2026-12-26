import "~/index.css";
import "../team/look/elbo.css";
import "../team/look/workspace.css";
import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { expect, it } from "vite-plus/test";
import { render } from "../../../test/render";
import { UsageLimitsPooled } from "./UsageLimitsPooled";

it("reports one account balance for session and weekly limits", async () => {
  const checkedAt = "2026-09-03T11:00:00.000Z";
  const provider: ServerProvider = {
    instanceId: ProviderInstanceId.make("codex"),
    driver: ProviderDriverKind.make("codex"),
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated", email: "qa@example.com" },
    models: [],
    slashCommands: [],
    skills: [],
    checkedAt,
    usageLimits: {
      checkedAt,
      resetCredits: { availableCount: 2 },
      windows: [
        {
          id: "five_hour",
          kind: "session",
          label: "Session",
          usedPercent: 40,
          windowDurationMins: 300,
          resetsAt: "2026-09-03T14:00:00.000Z",
        },
        {
          id: "weekly",
          kind: "weekly",
          label: "Weekly",
          usedPercent: 20,
          windowDurationMins: 10080,
          resetsAt: "2026-09-09T14:00:00.000Z",
        },
      ],
    },
  };
  const presentations = new Map([
    [
      EnvironmentId.make("local"),
      { entry: { target: { label: "Local" } }, serverConfig: { providers: [provider] } },
    ],
  ]);
  await using screen = await render(
    <UsageLimitsPooled presentations={presentations} now={Date.parse(checkedAt)} />,
  );
  await expect.element(screen.getByText(/2 reset credits banked/)).toBeVisible();
  await expect.element(screen.getByRole("button", { name: /Use reset/ })).toBeVisible();
  await expect.element(screen.getByText("Session", { exact: true })).toBeVisible();
  await expect.element(screen.getByText("Weekly", { exact: true })).toBeVisible();
  await expect.element(screen.getByText("checked just now")).toBeVisible();
  expect(screen.container.textContent).not.toContain("NaN");
  const root = document.documentElement;
  const theme = root.getAttribute("data-theme-id");
  const dark = root.classList.contains("dark");
  try {
    root.dataset.themeId = "elbo";
    for (const night of [true, false]) {
      root.classList.toggle("dark", night);
      for (const width of [320, 720]) {
        screen.container.style.width = width + "px";
        const panel = screen.container.querySelector<HTMLElement>("[data-elbo-quota]");
        expect(panel).not.toBeNull();
        if (!panel) continue;
        expect(getComputedStyle(panel).borderRadius).toBe("10px");
        expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
        expect(screen.container.querySelectorAll("[data-elbo-balance]")).toHaveLength(1);
      }
    }
  } finally {
    root.classList.toggle("dark", dark);
    if (theme === null) root.removeAttribute("data-theme-id");
    else root.setAttribute("data-theme-id", theme);
  }
});
