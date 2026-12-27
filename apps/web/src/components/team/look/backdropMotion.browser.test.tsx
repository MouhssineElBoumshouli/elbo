import { expect, it, vi } from "vite-plus/test";

import { render } from "../../../../test/render";
import { setElboBackdropAnimate, useElboBackdropAnimate } from "./backdropStyle";

const Shown = () => <output>{useElboBackdropAnimate() ? "moving" : "still"}</output>;

it("keeps a chosen backdrop moving with Windows' animations off, until its own switch stops it", async () => {
  window.localStorage.removeItem("elbo:backdrop-animate:v1");
  using _animationsOff = vi
    .spyOn(window, "matchMedia")
    .mockImplementation(
      (query) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
  await using screen = await render(<Shown />);
  await expect.element(screen.getByText("moving")).toBeVisible();
  setElboBackdropAnimate(false);
  await expect.element(screen.getByText("still")).toBeVisible();
  setElboBackdropAnimate(true);
});
