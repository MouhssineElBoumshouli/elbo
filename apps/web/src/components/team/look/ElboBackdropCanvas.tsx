// team-layer: Lightweight ambient canvas backdrops (Pixel Koi & ASCII Drift).
// Runs at a capped low frame rate (~24fps), pauses automatically when hidden, renders a crisp
// static frame under prefers-reduced-motion (never blank), and renders nothing in Clean/World Map.
import { useEffect, useRef } from "react";
import { useTheme } from "~/hooks/useTheme";
import { observeResize } from "~/lib/observeResize";
import { type ElboBackdropMode, useElboBackdrop } from "./backdropStyle";

interface KoiFish {
  x: number;
  y: number;
  heading: number;
  turnBias: number;
  phase: number;
  scale: number;
  warm: boolean;
  hammerhead: boolean;
}

const ASCII_GLYPHS = ["·", ":", "~", "+", "░", "▒"] as const;

function createKoiSchool(cols: number, rows: number, compact: boolean): KoiFish[] {
  const s = compact ? 0.62 : 1;
  return [
    {
      x: cols * 0.24,
      y: rows * 0.28,
      heading: 0.22,
      turnBias: 0.008,
      phase: 0.4,
      scale: 0.95 * s,
      warm: true,
      hammerhead: false,
    },
    {
      x: cols * 0.72,
      y: rows * 0.34,
      heading: 2.35,
      turnBias: -0.006,
      phase: 1.9,
      scale: 1.32 * s,
      warm: false,
      hammerhead: true,
    },
    {
      x: cols * 0.42,
      y: rows * 0.72,
      heading: -0.58,
      turnBias: 0.005,
      phase: 3.3,
      scale: 1.12 * s,
      warm: false,
      hammerhead: false,
    },
    {
      x: cols * 0.8,
      y: rows * 0.76,
      heading: -2.55,
      turnBias: -0.007,
      phase: 4.8,
      scale: 0.88 * s,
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
  compact: boolean,
  stepFish: boolean,
): void {
  const cell = compact ? 7 : 10;
  const cols = Math.max(18, Math.ceil(width / cell));
  const rows = Math.max(12, Math.ceil(height / cell));
  ctx.clearRect(0, 0, width, height);

  // Subtle floating pixel grain particles.
  const dotAlpha = isDark ? (isHero ? 0.28 : 0.16) : isHero ? 0.24 : 0.14;
  ctx.fillStyle = isDark ? `rgba(165, 180, 202, ${dotAlpha})` : `rgba(71, 85, 105, ${dotAlpha})`;
  const particleCount = compact ? 22 : isHero ? 56 : 34;
  for (let i = 0; i < particleCount; i += 1) {
    const px = Math.floor(((i * 97 + t * (5 + (i % 5))) % (cols * cell)) / cell) * cell;
    const py = Math.floor(((i * 53 + Math.sin(t * 0.45 + i) * 18) % (rows * cell)) / cell) * cell;
    if (py >= 0 && py < height) {
      ctx.fillRect(px + 2, py + 2, 2, 2);
    }
  }

  const strength = isHero ? 1 : 0.48;

  for (const fish of school) {
    if (stepFish) {
      fish.phase += 0.15;
      fish.heading += Math.sin(t * 0.35 + fish.phase * 0.18) * 0.014 + fish.turnBias * 0.18;
      const speed = 0.22 * fish.scale;
      fish.x += Math.cos(fish.heading) * speed;
      fish.y += Math.sin(fish.heading) * speed;
      const margin = 12;
      if (fish.x < -margin) fish.x = cols + margin;
      if (fish.x > cols + margin) fish.x = -margin;
      if (fish.y < -margin) fish.y = rows + margin;
      if (fish.y > rows + margin) fish.y = -margin;
    }

    const segments = 17;
    const cosH = Math.cos(fish.heading);
    const sinH = Math.sin(fish.heading);
    const perpX = -sinH;
    const perpY = cosH;

    for (let s = 0; s < segments; s += 1) {
      const ratio = s / (segments - 1);
      const sway = Math.sin(fish.phase - s * 0.42) * (0.35 + ratio * 2.2) * fish.scale;
      const dist = s * 1.15 * fish.scale;
      const sx = fish.x - cosH * dist + perpX * sway;
      const sy = fish.y - sinH * dist + perpY * sway;

      let radius = Math.sin(Math.pow(1 - ratio, 0.72) * Math.PI) * 2.35 * fish.scale;
      if (fish.hammerhead && s <= 2) {
        radius = Math.max(radius, (3.0 - s * 0.7) * fish.scale);
      }
      const finSpread = s >= 4 && s <= 6 ? 2.6 * fish.scale : 0;
      const span = Math.ceil(Math.max(radius, finSpread)) + 1;

      for (let dy = -span; dy <= span; dy += 1) {
        for (let dx = -span; dx <= span; dx += 1) {
          const gx = Math.round(sx + dx);
          const gy = Math.round(sy + dy);
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
          const d = Math.hypot(dx, dy);
          const isFin = finSpread > 0 && d <= finSpread && Math.abs(dx * perpX + dy * perpY) > 1.1;
          if (d > radius && !isFin) continue;
          const edgeFade = Math.max(0, 1 - d / (Math.max(radius, finSpread) + 0.45));
          const bayer = ((gx & 1) + ((gy & 1) << 1)) / 4;
          const density = edgeFade * (1 - ratio * 0.45);
          if (density < bayer * 0.28) continue;

          const alpha = Math.min(0.82, (0.16 + density * 0.62) * strength);
          if (fish.warm && (s + gx + gy) % 4 === 0) {
            ctx.fillStyle = isDark
              ? `rgba(165, 180, 252, ${alpha})`
              : `rgba(146, 118, 84, ${alpha})`;
          } else {
            ctx.fillStyle = isDark
              ? `rgba(214, 222, 236, ${alpha * 0.88})`
              : `rgba(24, 33, 47, ${alpha * 0.88})`;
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
  compact: boolean,
): void {
  const colW = compact ? 12 : 16;
  const rowH = compact ? 16 : 22;
  const cols = Math.ceil(width / colW);
  const rows = Math.ceil(height / rowH);
  ctx.clearRect(0, 0, width, height);
  ctx.font = compact
    ? "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    : "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const baseAlpha = isHero ? (isDark ? 0.52 : 0.44) : isDark ? 0.26 : 0.22;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const wave =
        Math.sin(c * 0.16 + t * 0.65) * 0.5 +
        Math.cos(r * 0.22 - t * 0.45) * 0.35 +
        Math.sin((c + r) * 0.09 + t * 0.3) * 0.15;
      const norm = (wave + 1) * 0.5;
      if (norm < 0.42) continue;
      const idx = Math.min(
        ASCII_GLYPHS.length - 1,
        Math.floor(((norm - 0.42) / 0.58) * ASCII_GLYPHS.length),
      );
      const glyph = ASCII_GLYPHS[idx];
      if (!glyph) continue;
      const alpha = baseAlpha * ((norm - 0.36) / 0.64);
      ctx.fillStyle = isDark ? `rgba(186, 198, 222, ${alpha})` : `rgba(51, 65, 85, ${alpha})`;
      ctx.fillText(glyph, c * colW + colW * 0.5, r * rowH + rowH * 0.5);
    }
  }
}

export function ElboBackdropCanvas({
  isHero,
  modeOverride,
  compact = false,
}: {
  readonly isHero: boolean;
  readonly modeOverride?: ElboBackdropMode;
  readonly compact?: boolean;
}) {
  const storedBackdrop = useElboBackdrop();
  const backdrop = modeOverride ?? storedBackdrop;
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const active = backdrop === "pixel-koi" || backdrop === "ascii-drift";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- drives an opt-in low-FPS ambient canvas that pauses when hidden and draws a crisp frame immediately on resize
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme === "dark";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frameIntervalMs = backdrop === "pixel-koi" ? 42 : 56;
    const cell = compact ? 7 : 10;
    let width = 0;
    let height = 0;
    let school: KoiFish[] = [];
    const start = performance.now();

    const paint = (now: number, stepFish: boolean) => {
      if (width < 2 || height < 2) return;
      const elapsed = (now - start) / 1000;
      if (backdrop === "pixel-koi") {
        drawPixelKoiFrame(ctx, width, height, school, elapsed, isDark, isHero, compact, stepFish);
      } else {
        drawAsciiDriftFrame(ctx, width, height, elapsed, isDark, isHero, compact);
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
      if (!initialized) {
        school = createKoiSchool(Math.ceil(width / cell), Math.ceil(height / cell), compact);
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
        paint(now, !reducedMotion);
      }
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      stopResize();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, backdrop, compact, isHero, resolvedTheme]);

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
