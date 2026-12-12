import { expect, it, vi } from "vite-plus/test";
import { render } from "../../../../test/render";
import { TurnPermissions } from "./TurnPermissions";

it("distinguishes the running mode from a pending elevation and can cancel it", async () => {
  const undo = vi.fn();
  await using screen = await render(
    <TurnPermissions current="auto" next="full-access" onUndo={undo} />,
  );
  await expect
    .element(screen.getByRole("status"))
    .toHaveTextContent("Running with AutoNext turn Full accessUndo");
  await screen.getByRole("button", { name: "Undo" }).click();
  expect(undo).toHaveBeenCalledExactlyOnceWith("auto");
});
