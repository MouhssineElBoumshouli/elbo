import { expect, it, vi } from "vite-plus/test";
import { render } from "../../../../../test/render";
import { ElboBackdropCanvas } from "./ElboBackdropCanvas";
import { setElboBackdrop, setElboBackdropAnimate } from "../backdropStyle";

function readAlphaFingerprint(canvas: HTMLCanvasElement): {
  visible: number;
  checksum: number;
} {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width === 0 || canvas.height === 0) return { visible: 0, checksum: 0 };
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let visible = 0;
  let checksum = 0;
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i] ?? 0;
    if (a > 12) {
      visible += 1;
      checksum = (checksum + a * ((i >> 2) % 97)) % 1_000_000_007;
    }
  }
  return { visible, checksum };
}

it("paints visible pixels and smoothly animates for both Pixel Sharks and ASCII Drift", async () => {
  setElboBackdropAnimate(true);
  for (const mode of ["pixel-koi", "ascii-drift"] as const) {
    setElboBackdrop(mode);
    await using screen = await render(
      <div style={{ position: "relative", width: 420, height: 240 }}>
        <ElboBackdropCanvas compact={false} />
      </div>,
    );
    const canvas = screen.container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.dataset.elboBackdropCanvas).toBe(mode);
    const initial = readAlphaFingerprint(canvas!);
    expect(initial.visible).toBeGreaterThan(200);

    await vi.waitFor(() => {
      const later = readAlphaFingerprint(canvas!);
      expect(later.visible).toBeGreaterThan(200);
      expect(later.checksum).not.toBe(initial.checksum);
    });
  }
  setElboBackdrop("clean");
});
