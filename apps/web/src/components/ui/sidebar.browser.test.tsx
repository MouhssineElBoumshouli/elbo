import { page, userEvent } from "vite-plus/test/browser";
import { expect, it } from "vite-plus/test";

import "~/index.css";

import { render } from "../../../test/render";
import { SidebarProvider, SidebarTrigger, useSidebar } from "./sidebar";

it("restores collapsed and expanded desktop state after remounting", async () => {
  await page.viewport(1280, 800);
  const storageKey = "sidebar_persistence_test";
  localStorage.removeItem(storageKey);
  const layout = () => (
    <SidebarProvider storageKey={storageKey}>
      <SidebarTrigger />
    </SidebarProvider>
  );
  {
    await using screen = await render(layout(), { router: false /* no routes involved */ });
    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
    await expect.element(trigger).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(trigger);
    await expect.element(trigger).toHaveAttribute("aria-pressed", "false");
  }
  {
    await using screen = await render(layout(), { router: false /* no routes involved */ });
    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
    await expect.element(trigger).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(trigger);
  }
  await using screen = await render(layout(), { router: false /* no routes involved */ });
  await expect
    .element(screen.getByRole("button", { name: "Toggle Sidebar" }))
    .toHaveAttribute("aria-pressed", "true");
  localStorage.removeItem(storageKey);
});

// team-layer: Workflows borrows the sidebar's width; closing the app there must not hide it for good.
it("does not remember a collapse that a page made for itself", async () => {
  await page.viewport(1280, 800);
  const storageKey = "sidebar_borrowed_test";
  localStorage.removeItem(storageKey);
  function Borrow() {
    const { setOpen } = useSidebar();
    return <button onClick={() => setOpen(false, { remember: false })}>Borrow</button>;
  }
  const layout = () => (
    <SidebarProvider storageKey={storageKey}>
      <SidebarTrigger />
      <Borrow />
    </SidebarProvider>
  );
  {
    await using screen = await render(layout(), { router: false /* no routes involved */ });
    await userEvent.click(screen.getByRole("button", { name: "Borrow" }));
    await expect
      .element(screen.getByRole("button", { name: "Toggle Sidebar" }))
      .toHaveAttribute("aria-pressed", "false");
  }
  await using screen = await render(layout(), { router: false /* no routes involved */ });
  await expect
    .element(screen.getByRole("button", { name: "Toggle Sidebar" }))
    .toHaveAttribute("aria-pressed", "true");
  localStorage.removeItem(storageKey);
});
