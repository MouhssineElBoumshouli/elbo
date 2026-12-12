// team-layer: Lightweight ambient canvas backdrops (Pixel Koi & ASCII Drift).
// Runs at a capped low frame rate (~24fps), pauses automatically when hidden or under
// prefers-reduced-motion, and renders nothing at all when Clean or World Map is selected.
import { useEffect, useRef } from "react";
import { useTheme } from "~/hooks/useTheme";
import { observeResize } from "~/lib/observeResize";
import { useElboBackdrop } from "./backdropStyle";

interface KoiFish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  turnBias: number;
  phase: number;
  scale: number;
  warm: boolean;
  hammerhead: boolean;
}

const ASCII_GLYPHS = [" ", "·", ":", "~", "+", "░"] as const;

function createKoiSchool(cols: number, rows: number): KoiFish[] {
  return [
    {
      x: cols * 0.28,
      y: rows * 0.24,
      vx: 0.14,
      vy: 0.04,
      heading: 0.25,
      turnBias: 0.008,
      phase: 0,
      scale: 0.92,
      warm: true,
      hammerhead: false,
    },
    {
      x: cols * 0.68,
      y: rows * 0.36,
      vx: -0.11,
      vy: 0.08,
      heading: 2.4,
      turnBias: -0.006,
      phase: 1.7,
      scale: 1.28,
      warm: false,
      hammerhead: true,
    },
    {
      x: cols * 0.44,
      y: rows * 0.72,
      vx: 0.1,
      vy: -0.07,
      heading: -0.65,
      turnBias: 0.005,
      phase: 3.1,
      scale: 1.08,
      warm: false,
      hammerhead: false,
    },
    {
      x: cols * 0.78,
      y: rows * 0.76,
      vx: -0.09,
      vy: -0.05,
      heading: -2.6,
      turnBias: -0.007,
      phase: 4.5,
      scale: 0.84,
      warm: true,
      hammerhead: false,
    },
  ];
}

function drawPixelKoiFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  school: KoiFish[],
  t: number,
  isDark: boolean,
  isHero: boolean,
  stepFish: boolean,
): void {
  const cell = 10;
  const cols = Math.max(24, Math.ceil(width / cell));
  const rows = Math.max(16, Math.ceil(height / cell));
  ctx.clearRect(0, 0, width, height);

  // Delicate ambient dither particles drifting subtly in the background.
  const dotAlpha = isDark ? (isHero ? 0.14 : 0.07) : isHero ? 0.12 : 0.06;
  ctx.fillStyle = isDark ? `rgba(148, 163, 184, ${dotAlpha})` : `rgba(100, 116, 139, ${dotAlpha})`;
  const particleCount = isHero ? 42 : 24;
  for (let i = 0; i < particleCount; i += 1) {
    const px = Math.floor(((i * 97 + t * (4 + (i % 5))) % (cols * cell)) / cell) * cell;
    const py = Math.floor(((i * 53 + Math.sin(t * 0.4 + i) * 18) % (rows * cell)) / cell) * cell;
    if (py >= 0 && py < height) {
      ctx.fillRect(px + 3, py + 3, 2, 2);
    }
  }

  const baseStrength = isHero ? 1 : 0.42;

  for (const fish of school) {
    if (stepFish) {
      fish.phase += 0.14;
      fish.heading += Math.sin(t * 0.35 + fish.phase * 0.18) * 0.014 + fish.turnBias * 0.18;
      const speed = 0.2 * fish.scale;
      fish.x += Math.cos(fish.heading) * speed;
      fish.y += Math.sin(fish.heading) * speed;
      const margin = 12;
      if (fish.x < -margin) fish.x = cols + margin;
      if (fish.x > cols + margin) fish.x = -margin;
      if (fish.y < -margin) fish.y = rows + margin;
      if (fish.y > rows + margin) fish.y = -margin;
    }

    const segments = 16;
    const cosH = Math.cos(fish.heading);
    const sinH = Math.sin(fish.heading);
    const perpX = -sinH;
    const perpY = cosH;

    for (let s = 0; s < segments; s += 1) {
      const ratio = s / (segments - 1);
      const sway = Math.sin(fish.phase - s * 0.42) * (0.35 + ratio * 2.1) * fish.scale;
      const dist = s * 1.15 * fish.scale;
      const sx = fish.x - cosH * dist + perpX * sway;
      const sy = fish.y - sinH * dist + perpY * sway;

      // Body width tapers from head to tail; hammerhead flares subtly at s = 1..2.
      let radius = Math.sin(Math.pow(1 - ratio, 0.72) * Math.PI) * 2.2 * fish.scale;
      if (fish.hammerhead && s <= 2) {
        radius = Math.max(radius, (2.8 - s * 0.7) * fish.scale);
      }
      // Pectoral fins around segment 4..6.
      const finSpread = s >= 4 && s <= 6 ? 2.4 * fish.scale : 0;
      const span = Math.ceil(Math.max(radius, finSpread)) + 1;

      for (let dy = -span; dy <= span; dy += 1) {
        for (let dx = -span; dx <= span; dx += 1) {
          const gx = Math.round(sx + dx);
          const gy = Math.round(sy + dy);
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
          const d = Math.hypot(dx, dy);
          const isFin = finSpread > 0 && d <= finSpread && Math.abs(dx * perpX + dy * perpY) > 1.2;
          if (d > radius && !isFin) continue;
          // Ordered pixel dither creates the crisp retro-studio mosaic silhouette.
          const edgeFade = Math.max(0, 1 - d / (Math.max(radius, finSpread) + 0.4));
          const bayer = ((gx & 1) + ((gy & 1) << 1)) / 4;
          const density = edgeFade * (1 - ratio * 0.48);
          if (density < bayer * 0.35) continue;

          const alpha = Math.min(0.42, (0.08 + density * 0.32) * baseStrength);
          if (fish.warm && (s + gx + gy) % 5 === 0) {
            ctx.fillStyle = isDark
              ? `rgba(165, 180, 252, ${alpha * 1.1})`
              : `rgba(146, 118, 84, ${alpha * 1.15})`;
          } else {
            ctx.fillStyle = isDark ? `rgba(203, 213, 225, ${alpha})` : `rgba(30, 41, 59, ${alpha})`;
          }
          ctx.fillRect(gx * cell + 1, gy * cell + 1, cell - 2, cell - 2);
        }
      }
    }
  }
}

function drawAsciiDriftFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isDark: boolean,
  isHero: boolean,
): void {
  const colW = 16;
  const rowH = 22;
  const cols = Math.ceil(width / colW);
  const rows = Math.ceil(height / rowH);
  ctx.clearRect(0, 0, width, height);
  ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const baseAlpha = isHero ? (isDark ? 0.24 : 0.2) : isDark ? 0.1 : 0.08;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const wave =
        Math.sin(c * 0.16 + t * 0.65) * 0.5 +
        Math.cos(r * 0.22 - t * 0.45) * 0.35 +
        Math.sin((c + r) * 0.09 + t * 0.3) * 0.15;
      const norm = (wave + 1) * 0.5;
      if (norm < 0.52) continue;
      const idx = Math.min(
        ASCII_GLYPHS.length - 1,
        Math.floor(((norm - 0.52) / 0.48) * ASCII_GLYPHS.length),
      );
      const glyph = ASCII_GLYPHS[idx];
      if (!glyph || glyph === " ") continue;
      const alpha = baseAlpha * ((norm - 0.45) / 0.55);
      ctx.fillStyle = isDark ? `rgba(148, 163, 184, ${alpha})` : `rgba(71, 85, 105, ${alpha})`;
      ctx.fillText(glyph, c * colW + colW * 0.5, r * rowH + rowH * 0.5);
    }
  }
}

export function ElboBackdropCanvas({ isHero }: { readonly isHero: boolean }) {
  const backdrop = useElboBackdrop();
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const active = backdrop === "pixel-koi" || backdrop === "ascii-drift";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- drives an opt-in low-FPS ambient canvas that pauses when hidden or under reduced motion
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme === "dark";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frameIntervalMs = backdrop === "pixel-koi" ? 42 : 56;
    let width = 0;
    let height = 0;
    let school: KoiFish[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      school = createKoiSchool(Math.ceil(width / 10), Math.ceil(height / 10));
    };

    resize();
    const stopResize = observeResize(canvas, resize);

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      if (!document.hidden && now - lastDraw >= frameIntervalMs) {
        lastDraw = now;
        const elapsed = (now - start) / 1000;
        if (backdrop === "pixel-koi") {
          drawPixelKoiFrame(ctx, width, height, school, elapsed, isDark, isHero, !reducedMotion);
        } else {
          drawAsciiDriftFrame(ctx, width, height, elapsed, isDark, isHero);
        }
      }
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(performance.now() + frameIntervalMs);
    return () => {
      stopResize();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, backdrop, isHero, resolvedTheme]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-elbo-backdrop-canvas={backdrop}
      className="pointer-events-none absolute inset-0 z-0 size-full select-none"
    />
  );
}
