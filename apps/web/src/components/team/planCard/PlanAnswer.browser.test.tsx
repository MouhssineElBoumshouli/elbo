import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../../test/render";
import { PlanAnswer } from "./PlanAnswer";

it("accepts the plan with one press", async () => {
  const onSend = vi.fn(async () => {});
  await using screen = await render(<PlanAnswer onSend={onSend} />);
  await screen.getByRole("button", { name: "Go ahead" }).click();
  expect(onSend).toHaveBeenCalledExactlyOnceWith("Yes, go ahead with this plan.");
});

it("can be pressed again when the answer did not leave", async () => {
  const onSend = vi.fn(async () => {
    throw new Error("Offline");
  });
  await using screen = await render(<PlanAnswer onSend={onSend} />);
  const button = screen.getByRole("button", { name: "Go ahead" });
  await button.click();
  await expect.element(button).toBeEnabled();
});

it("sends nothing when the person wants changes", async () => {
  const onSend = vi.fn(async () => {});
  const onChangeIt = vi.fn();
  await using screen = await render(<PlanAnswer onSend={onSend} onChangeIt={onChangeIt} />);
  await screen.getByRole("button", { name: "Change it" }).click();
  expect(onChangeIt).toHaveBeenCalledOnce();
  expect(onSend).not.toHaveBeenCalled();
});
