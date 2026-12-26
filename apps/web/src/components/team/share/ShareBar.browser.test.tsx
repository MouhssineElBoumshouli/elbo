import type { TeamShareView } from "@t3tools/contracts/teamShare";
import { expect, it, vi } from "vite-plus/test";
import { render } from "../../../../test/render";
import { ShareBarView } from "./ShareBar";

const show = (view: TeamShareView) => {
  const onAct = vi.fn();
  const onTellAgent = vi.fn();
  return {
    onAct,
    onTellAgent,
    screen: render(
      <ShareBarView view={view} pending={null} onAct={onAct} onTellAgent={onTellAgent} />,
    ),
  };
};

it("shares and undoes with one press", async () => {
  const unshared = show({ _tag: "Unshared", files: 2 });
  await using first = await unshared.screen;
  await first.getByRole("button", { name: "Share" }).click();
  expect(unshared.onAct).toHaveBeenCalledExactlyOnceWith("share");

  const shared = show({ _tag: "Shared" });
  await using second = await shared.screen;
  await second.getByRole("button", { name: "Undo" }).click();
  expect(shared.onAct).toHaveBeenCalledExactlyOnceWith("undo");
});

it("asks for a look at a combined version, with two ways out", async () => {
  const look = show({ _tag: "QuickLook", others: ["Yassin"], finished: true });
  await using screen = await look.screen;
  await expect
    .element(screen.getByRole("status"))
    .toHaveTextContent(
      "Does this still look right?It now includes the work of Yassin. Try it, then share.",
    );
  await screen.getByRole("button", { name: "Something's wrong" }).click();
  await screen.getByRole("menuitem", { name: "Tell the AI what's wrong" }).click();
  expect(look.onTellAgent).toHaveBeenCalledOnce();
  expect(look.onAct).not.toHaveBeenCalled();
  await screen.getByRole("button", { name: "Looks good, share" }).click();
  expect(look.onAct).toHaveBeenCalledExactlyOnceWith("confirm");
});

it("cannot share a version the AI did not finish", async () => {
  await using screen = await show({ _tag: "QuickLook", others: ["Yassin"], finished: false })
    .screen;
  await expect
    .element(screen.getByRole("button", { name: "Something's wrong" }))
    .toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Looks good, share" }).query()).toBeNull();
});
