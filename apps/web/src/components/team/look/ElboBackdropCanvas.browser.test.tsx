import { expect, it } from "vite-plus/test";
import { render } from "../../../../test/render";
import { ElboBackdropCanvas } from "./ElboBackdropCanvas";
import { setElboBackdrop } from "./backdropStyle";

function countVisiblePixels(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let visible = 0;
  for (let i = 3; i < data.length; i += 4) {
    if ((data[i] ?? 0) > 12) visible += 1;
  }
  return visible;
}

it("paints visible pixels for both Pixel Koi and ASCII Drift backdrops", async () => {
  for (const mode of ["pixel-koi", "ascii-drift"] as const) {
    setElboBackdrop(mode);
    await using screen = await render(
      <div style={{ position: "relative", width: 420, height: 240 }}>
        <ElboBackdropCanvas isHero />
      </div>,
    );
    const canvas = screen.container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.dataset.elboBackdropCanvas).toBe(mode);
    expect(countVisiblePixels(canvas!)).toBeGreaterThan(200);
  }
  setElboBackdrop("clean");
});
