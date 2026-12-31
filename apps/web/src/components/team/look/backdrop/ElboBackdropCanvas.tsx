// team-layer: draws the moving backdrops (Pixel Sharks, ASCII Drift) about 30 times a second.
import { useEffect, useRef } from "react";
import { useTheme } from "~/hooks/useTheme";
import { observeResize } from "~/lib/observeResize";
import { useElboBackdrop, useElboBackdropAnimate } from "../backdropStyle";
import { drawAsciiDriftFrame } from "./paintAscii";
import { drawPixelSharksFrame } from "./paintSharks";
import { createCreatureSchool, type SeaCreature, stepCreature } from "./seaCreatures";

export function ElboBackdropCanvas({
  compact,
}: {
  /** The small preview in Settings: smaller animals, drawn stronger. */
  readonly compact: boolean;
}) {
  const backdrop = useElboBackdrop();
  const animate = useElboBackdropAnimate();
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const active = backdrop === "pixel-koi" || backdrop === "ascii-drift";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- drives an opt-in low-FPS ambient canvas that animates smoothly unless paused in Settings or window is hidden
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const offscreen = document.createElement("canvas");
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!offCtx) return;

    const isDark = resolvedTheme === "dark";
    const frameIntervalMs = backdrop === "pixel-koi" ? 32 : 36;
    const cell = compact ? 4 : 6;
    let width = 0;
    let height = 0;
    let cols = 1;
    let rows = 1;
    let school: SeaCreature[] = [];
    const start = performance.now();
    let lastStep = start;

    const paint = (now: number, advance: boolean) => {
      if (width < 2 || height < 2) return;
      const elapsed = (now - start) / 1000;
      if (backdrop === "pixel-koi") {
        if (advance) {
          const dt = Math.min(0.05, Math.max(0.008, (now - lastStep) / 1000));
          lastStep = now;
          for (const creature of school) {
            stepCreature(creature, dt, elapsed, cols, rows);
          }
        }
        drawPixelSharksFrame(
          ctx,
          offCtx,
          cols,
          rows,
          width,
          height,
          school,
          cell,
          elapsed,
          isDark,
          compact,
        );
      } else {
        drawAsciiDriftFrame(ctx, width, height, elapsed, isDark, compact);
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(0, Math.floor(rect.width));
      const nextHeight = Math.max(0, Math.floor(rect.height));
      if (nextWidth < 2 || nextHeight < 2) return;
      const initialized = school.length > 0;
      width = nextWidth;
      height = nextHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(16, Math.ceil(width / cell));
      rows = Math.max(12, Math.ceil(height / cell));
      if (offscreen.width !== cols || offscreen.height !== rows) {
        offscreen.width = cols;
        offscreen.height = rows;
      }
      if (!initialized) {
        school = createCreatureSchool(cols, rows, compact);
      }
      paint(performance.now(), false);
    };

    resize();
    const stopResize = observeResize(canvas, resize);

    let rafId = 0;
    let lastDraw = Number.NEGATIVE_INFINITY;

    const renderFrame = (now: number) => {
      if (!document.hidden && now - lastDraw >= frameIntervalMs) {
        lastDraw = now;
        paint(now, true);
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    if (animate) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      stopResize();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, animate, backdrop, compact, resolvedTheme]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-elbo-backdrop-canvas={backdrop}
      className="pointer-events-none absolute inset-0 size-full select-none"
    />
  );
}
