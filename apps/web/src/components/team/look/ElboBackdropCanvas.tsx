// team-layer: Lightweight ambient canvas backdrops (Pixel Sharks & ASCII Drift).
// Runs smoothly at ~30fps whenever active and Animate backdrop is enabled, pauses automatically
// when the window is hidden, and renders nothing in Clean or World Map modes.
import { useEffect, useRef } from "react";
import { useTheme } from "~/hooks/useTheme";
import { observeResize } from "~/lib/observeResize";
import { type ElboBackdropMode, useElboBackdrop, useElboBackdropAnimate } from "./backdropStyle";

type CreatureKind = "hammerhead" | "reef" | "koi";

interface SpinePoint {
  x: number;
  y: number;
}

interface SeaCreature {
  kind: CreatureKind;
  heading: number;
  speed: number;
  scale: number;
  segLen: number;
  swimPhase: number;
  swimFreq: number;
  wanderFreq: number;
  wanderAmp: number;
  turnBias: number;
  seed: number;
  pts: SpinePoint[];
}

const SPINE_JOINTS = 28;
const ASCII_GLYPHS = ["·", ":", "~", "+", "░", "▒"] as const;

// 4x4 ordered Bayer matrix normalized to 0..1 for crisp studio mosaic edge dithering.
const BAYER_4X4 = [
  0,
  8 / 16,
  2 / 16,
  10 / 16,
  12 / 16,
  4 / 16,
  14 / 16,
  6 / 16,
  3 / 16,
  11 / 16,
  1 / 16,
  9 / 16,
  15 / 16,
  7 / 16,
  13 / 16,
  5 / 16,
] as const;

function buildSpine(
  headX: number,
  headY: number,
  heading: number,
  segLen: number,
  curveBias: number,
): SpinePoint[] {
  const pts: SpinePoint[] = [];
  let x = headX;
  let y = headY;
  let angle = heading;
  for (let i = 0; i < SPINE_JOINTS; i += 1) {
    pts.push({ x, y });
    angle -= curveBias * 0.025;
    x -= Math.cos(angle) * segLen;
    y -= Math.sin(angle) * segLen;
  }
  return pts;
}

function createCreatureSchool(width: number, height: number, compact: boolean): SeaCreature[] {
  const baseScale = compact ? 0.56 : 1.08;
  const speedScale = compact ? 0.55 : 1;
  const specs: ReadonlyArray<{
    kind: CreatureKind;
    rx: number;
    ry: number;
    heading: number;
    speed: number;
    scale: number;
    swimFreq: number;
    wanderFreq: number;
    wanderAmp: number;
    turnBias: number;
    seed: number;
  }> = [
    {
      kind: "hammerhead",
      rx: 0.68,
      ry: 0.34,
      heading: 2.35,
      speed: 58,
      scale: 1.16,
      swimFreq: 3.4,
      wanderFreq: 0.28,
      wanderAmp: 0.34,
      turnBias: -0.05,
      seed: 0.8,
    },
    {
      kind: "hammerhead",
      rx: 0.28,
      ry: 0.7,
      heading: -0.52,
      speed: 52,
      scale: 1.0,
      swimFreq: 3.8,
      wanderFreq: 0.31,
      wanderAmp: 0.38,
      turnBias: 0.04,
      seed: 2.6,
    },
    {
      kind: "koi",
      rx: 0.24,
      ry: 0.28,
      heading: 0.35,
      speed: 46,
      scale: 0.84,
      swimFreq: 4.3,
      wanderFreq: 0.36,
      wanderAmp: 0.44,
      turnBias: 0.07,
      seed: 4.4,
    },
    ...(compact
      ? []
      : [
          {
            kind: "reef" as const,
            rx: 0.82,
            ry: 0.78,
            heading: -2.42,
            speed: 62,
            scale: 0.94,
            swimFreq: 3.9,
            wanderFreq: 0.25,
            wanderAmp: 0.32,
            turnBias: -0.06,
            seed: 5.9,
          },
        ]),
  ];

  return specs.map((spec) => {
    const scale = spec.scale * baseScale;
    const segLen = (compact ? 4.4 : 8.8) * scale;
    const headX = width * spec.rx;
    const headY = height * spec.ry;
    return {
      kind: spec.kind,
      heading: spec.heading,
      speed: spec.speed * speedScale,
      scale,
      segLen,
      swimPhase: spec.seed * 1.7,
      swimFreq: spec.swimFreq,
      wanderFreq: spec.wanderFreq,
      wanderAmp: spec.wanderAmp,
      turnBias: spec.turnBias,
      seed: spec.seed,
      pts: buildSpine(headX, headY, spec.heading, segLen, Math.sign(spec.turnBias) || 1),
    };
  });
}

function stepCreature(
  creature: SeaCreature,
  dt: number,
  elapsed: number,
  width: number,
  height: number,
): void {
  creature.swimPhase += dt * creature.swimFreq;
  const wander =
    Math.sin(elapsed * creature.wanderFreq + creature.seed) * creature.wanderAmp +
    Math.cos(elapsed * creature.wanderFreq * 0.53 + creature.seed * 1.9) *
      (creature.wanderAmp * 0.45);
  creature.heading += (wander + creature.turnBias) * dt;

  const head = creature.pts[0];
  if (!head) return;
  head.x += Math.cos(creature.heading) * creature.speed * dt;
  head.y += Math.sin(creature.heading) * creature.speed * dt;

  // Follow kinematics along the spine so turns bend naturally through the full body.
  for (let i = 1; i < creature.pts.length; i += 1) {
    const prev = creature.pts[i - 1]!;
    const cur = creature.pts[i]!;
    const dx = prev.x - cur.x;
    const dy = prev.y - cur.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.0001) {
      cur.x = prev.x - (dx / dist) * creature.segLen;
      cur.y = prev.y - (dy / dist) * creature.segLen;
    }
  }

  // Wrap smoothly only after the entire creature exits an edge so it glides back in whole.
  const pad = creature.segLen * SPINE_JOINTS * 0.95;
  let shiftX = 0;
  let shiftY = 0;
  if (head.x < -pad) shiftX = width + pad * 2;
  else if (head.x > width + pad) shiftX = -(width + pad * 2);
  if (head.y < -pad) shiftY = height + pad * 2;
  else if (head.y > height + pad) shiftY = -(height + pad * 2);

  if (shiftX !== 0 || shiftY !== 0) {
    for (const pt of creature.pts) {
      pt.x += shiftX;
      pt.y += shiftY;
    }
  }
}

interface MosaicGrid {
  cols: number;
  rows: number;
  density: Float32Array;
  palette: Uint8Array;
}

function stampDisk(
  grid: MosaicGrid,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  pal: number,
): void {
  const span = Math.ceil(radius) + 1;
  const minX = Math.max(0, Math.floor(cx - span));
  const maxX = Math.min(grid.cols - 1, Math.ceil(cx + span));
  const minY = Math.max(0, Math.floor(cy - span));
  const maxY = Math.min(grid.rows - 1, Math.ceil(cy + span));
  const invR = 1 / Math.max(0.45, radius + 0.35);

  for (let gy = minY; gy <= maxY; gy += 1) {
    const rowOff = gy * grid.cols;
    for (let gx = minX; gx <= maxX; gx += 1) {
      const d = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
      if (d > radius + 0.35) continue;
      const v = (1 - d * invR) * strength;
      const idx = rowOff + gx;
      if (v > (grid.density[idx] ?? 0)) {
        grid.density[idx] = v;
        grid.palette[idx] = pal;
      }
    }
  }
}

function stampSweptFin(
  grid: MosaicGrid,
  baseX: number,
  baseY: number,
  dirX: number,
  dirY: number,
  length: number,
  baseWidth: number,
  pal: number,
): void {
  const steps = Math.max(4, Math.ceil(length * 2.2));
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const px = baseX + dirX * (length * f);
    const py = baseY + dirY * (length * f);
    const rad = Math.max(0.42, baseWidth * (1 - f * 0.78));
    stampDisk(grid, px, py, rad, 0.86 - f * 0.34, pal);
  }
}

function rasterizeCreature(grid: MosaicGrid, creature: SeaCreature, cell: number): void {
  const pal = creature.kind === "koi" ? 2 : 1;
  const s = creature.scale;
  const n = creature.pts.length;
  const renderedX = new Float32Array(n);
  const renderedY = new Float32Array(n);
  const tanX = new Float32Array(n);
  const tanY = new Float32Array(n);

  // Compute local tangents and apply traveling sinusoidal swim undulation along the spine.
  for (let i = 0; i < n; i += 1) {
    const cur = creature.pts[i]!;
    const prev = creature.pts[Math.max(0, i - 1)]!;
    const next = creature.pts[Math.min(n - 1, i + 1)]!;
    let dx = prev.x - next.x;
    let dy = prev.y - next.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.0001) {
      dx = Math.cos(creature.heading);
      dy = Math.sin(creature.heading);
    } else {
      dx /= len;
      dy /= len;
    }
    tanX[i] = dx;
    tanY[i] = dy;

    const ratio = i / (n - 1);
    const swayAmp = (creature.kind === "koi" ? 1.85 : 1.55) * s * cell * Math.pow(ratio, 1.32);
    const sway = Math.sin(creature.swimPhase - i * 0.34) * swayAmp;
    const perpX = -dy;
    const perpY = dx;
    renderedX[i] = (cur.x + perpX * sway) / cell;
    renderedY[i] = (cur.y + perpY * sway) / cell;
  }

  // 1) Hammerhead cephalofoil (iconic wide T-shaped head with slightly swept tips).
  if (creature.kind === "hammerhead") {
    const hx = renderedX[0]!;
    const hy = renderedY[0]!;
    const fx = tanX[0]!;
    const fy = tanY[0]!;
    const px = -fy;
    const py = fx;
    const halfSpan = 3.7 * s;
    const steps = Math.max(8, Math.ceil(halfSpan * 4));
    for (let k = -steps; k <= steps; k += 1) {
      const f = k / steps;
      const along = f * halfSpan;
      const sweepBack = Math.abs(f) * 0.85 * s;
      const gx = hx + px * along - fx * sweepBack;
      const gy = hy + py * along - fy * sweepBack;
      const tipBulge = Math.abs(f) > 0.72 ? 1.15 : 0.92;
      stampDisk(grid, gx, gy, 0.88 * s * tipBulge, 0.96, pal);
    }
  }

  // 2) Swept-back pectoral fins (broad triangular wings behind the shoulders).
  const pecIdx = creature.kind === "koi" ? 6 : 7;
  if (pecIdx < n) {
    const bx = renderedX[pecIdx]!;
    const by = renderedY[pecIdx]!;
    const fx = tanX[pecIdx]!;
    const fy = tanY[pecIdx]!;
    const px = -fy;
    const py = fx;
    const finLen = (creature.kind === "koi" ? 3.2 : 4.7) * s;
    const finW = (creature.kind === "koi" ? 1.05 : 1.32) * s;
    for (const side of [-1, 1] as const) {
      const dirX = -fx * 0.62 + px * side * 0.78;
      const dirY = -fy * 0.62 + py * side * 0.78;
      stampSweptFin(
        grid,
        bx + px * side * 0.8 * s,
        by + py * side * 0.8 * s,
        dirX,
        dirY,
        finLen,
        finW,
        pal,
      );
    }
  }

  // 3) Smaller pelvic fins further back along the torso.
  const pelIdx = 16;
  if (pelIdx < n) {
    const bx = renderedX[pelIdx]!;
    const by = renderedY[pelIdx]!;
    const fx = tanX[pelIdx]!;
    const fy = tanY[pelIdx]!;
    const px = -fy;
    const py = fx;
    const finLen = 2.05 * s;
    const finW = 0.78 * s;
    for (const side of [-1, 1] as const) {
      const dirX = -fx * 0.74 + px * side * 0.67;
      const dirY = -fy * 0.74 + py * side * 0.67;
      stampSweptFin(
        grid,
        bx + px * side * 0.45 * s,
        by + py * side * 0.45 * s,
        dirX,
        dirY,
        finLen,
        finW,
        pal,
      );
    }
  }

  // 4) Muscular tapering torso along the spine.
  for (let i = 0; i < n - 2; i += 1) {
    const ratio = i / (n - 1);
    let radius: number;
    if (creature.kind === "hammerhead") {
      if (ratio < 0.1) {
        radius = (0.9 + ratio * 3.5) * s;
      } else {
        radius = Math.max(0.42 * s, Math.sin(Math.pow(1 - ratio, 0.76) * Math.PI) * 2.25 * s);
      }
    } else if (creature.kind === "koi") {
      radius = Math.max(0.4 * s, Math.sin(Math.pow(1 - ratio, 0.66) * Math.PI) * 2.15 * s);
    } else {
      radius = Math.max(0.42 * s, Math.sin(Math.pow(1 - ratio, 0.72) * Math.PI) * 2.1 * s);
    }
    const coreWeight = 1.02 - ratio * 0.22;
    stampDisk(grid, renderedX[i]!, renderedY[i]!, radius, coreWeight, pal);
  }

  // 5) Forked crescent caudal (tail) fin sweeping organically behind the peduncle.
  const tailIdx = n - 3;
  const tx = renderedX[tailIdx]!;
  const ty = renderedY[tailIdx]!;
  const tfx = tanX[tailIdx]!;
  const tfy = tanY[tailIdx]!;
  const tpx = -tfy;
  const tpy = tfx;
  const upperLen = (creature.kind === "koi" ? 3.2 : 4.2) * s;
  const lowerLen = (creature.kind === "koi" ? 2.7 : 2.9) * s;
  stampSweptFin(
    grid,
    tx,
    ty,
    -tfx * 0.76 + tpx * 0.65,
    -tfy * 0.76 + tpy * 0.65,
    upperLen,
    0.9 * s,
    pal,
  );
  stampSweptFin(
    grid,
    tx,
    ty,
    -tfx * 0.76 - tpx * 0.65,
    -tfy * 0.76 - tpy * 0.65,
    lowerLen,
    0.75 * s,
    pal,
  );
}

function drawPixelSharksFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  school: SeaCreature[],
  grid: MosaicGrid,
  cell: number,
  elapsed: number,
  isDark: boolean,
  isHero: boolean,
  compact: boolean,
): void {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient stippled pixel mist drifting gently across the water.
  const dotAlpha = isDark ? (isHero ? 0.24 : 0.14) : isHero ? 0.2 : 0.12;
  ctx.fillStyle = isDark ? `rgba(176, 190, 214, ${dotAlpha})` : `rgba(82, 96, 116, ${dotAlpha})`;
  const particleCount = compact ? 28 : isHero ? 74 : 42;
  for (let i = 0; i < particleCount; i += 1) {
    const px =
      Math.floor(((((i * 131 + elapsed * (8 + (i % 7) * 2.2)) % width) + width) % width) / cell) *
      cell;
    const py =
      Math.floor(
        ((((i * 73 + Math.sin(elapsed * 0.55 + i * 0.9) * 22) % height) + height) % height) / cell,
      ) * cell;
    ctx.fillRect(px + 2, py + 2, 2, 2);
  }

  grid.density.fill(0);
  grid.palette.fill(0);
  for (const creature of school) {
    rasterizeCreature(grid, creature, cell);
  }

  const strength = isHero ? 1 : 0.54;
  const tile = Math.max(2, cell - 1);

  for (let gy = 0; gy < grid.rows; gy += 1) {
    const rowOff = gy * grid.cols;
    for (let gx = 0; gx < grid.cols; gx += 1) {
      const idx = rowOff + gx;
      const d = grid.density[idx] ?? 0;
      if (d <= 0.04) continue;

      // 4x4 ordered Bayer dithering turns silhouettes into crisp stippled mosaic pixels.
      const bayer = BAYER_4X4[((gy & 3) << 2) | (gx & 3)] ?? 0;
      if (d < bayer * 0.52) continue;

      const grain = (((gx * 374761393 + gy * 668265263) >>> 16) & 15) / 15;
      const pal = grid.palette[idx] ?? 1;
      const alpha = Math.min(0.88, (0.18 + d * 0.64 + grain * 0.08) * strength);

      if (pal === 2) {
        // Warm dappled olive/bronze koi spots.
        const spot = (gx * 3 + gy * 5) % 7 === 0 || (grain > 0.72 && d > 0.35);
        if (isDark) {
          ctx.fillStyle = spot
            ? `rgba(216, 198, 162, ${alpha})`
            : `rgba(176, 186, 206, ${alpha * 0.86})`;
        } else {
          ctx.fillStyle = spot
            ? `rgba(116, 102, 72, ${alpha})`
            : `rgba(62, 68, 76, ${alpha * 0.85})`;
        }
      } else {
        // Cool studio slate / silver-indigo hammerhead & reef sharks.
        const core = d > 0.62;
        if (isDark) {
          ctx.fillStyle = core
            ? `rgba(214, 224, 242, ${alpha})`
            : `rgba(164, 178, 208, ${alpha * 0.9})`;
        } else {
          ctx.fillStyle = core
            ? `rgba(42, 52, 68, ${alpha})`
            : `rgba(92, 104, 124, ${alpha * 0.88})`;
        }
      }

      ctx.fillRect(gx * cell, gy * cell, tile, tile);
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
  const midC = cols * 0.5;
  const midR = rows * 0.5;
  ctx.clearRect(0, 0, width, height);
  ctx.font = compact
    ? "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    : "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const baseAlpha = isHero ? (isDark ? 0.54 : 0.44) : isDark ? 0.28 : 0.22;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const radial = Math.hypot((c - midC) * 0.14, (r - midR) * 0.18);
      const wave =
        Math.sin(c * 0.13 + r * 0.08 - t * 1.15) * 0.46 +
        Math.cos(r * 0.15 - c * 0.07 + t * 0.88) * 0.34 +
        Math.sin(radial * 1.35 - t * 1.3) * 0.2;
      const norm = (wave + 1) * 0.5;
      if (norm < 0.44) continue;
      const idx = Math.min(
        ASCII_GLYPHS.length - 1,
        Math.floor(((norm - 0.44) / 0.56) * ASCII_GLYPHS.length),
      );
      const glyph = ASCII_GLYPHS[idx];
      if (!glyph) continue;
      const alpha = baseAlpha * ((norm - 0.38) / 0.62);
      ctx.fillStyle = isDark ? `rgba(186, 198, 224, ${alpha})` : `rgba(51, 65, 85, ${alpha})`;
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
  const animate = useElboBackdropAnimate();
  const backdrop = modeOverride ?? storedBackdrop;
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

    const isDark = resolvedTheme === "dark";
    const frameIntervalMs = backdrop === "pixel-koi" ? 32 : 36;
    const cell = compact ? 5 : 8;
    let width = 0;
    let height = 0;
    let school: SeaCreature[] = [];
    let grid: MosaicGrid = {
      cols: 1,
      rows: 1,
      density: new Float32Array(1),
      palette: new Uint8Array(1),
    };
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
            stepCreature(creature, dt, elapsed, width, height);
          }
        }
        drawPixelSharksFrame(
          ctx,
          width,
          height,
          school,
          grid,
          cell,
          elapsed,
          isDark,
          isHero,
          compact,
        );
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
      const cols = Math.max(12, Math.ceil(width / cell));
      const rows = Math.max(10, Math.ceil(height / cell));
      if (grid.cols !== cols || grid.rows !== rows) {
        grid = {
          cols,
          rows,
          density: new Float32Array(cols * rows),
          palette: new Uint8Array(cols * rows),
        };
      }
      if (!initialized) {
        school = createCreatureSchool(width, height, compact);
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
  }, [active, animate, backdrop, compact, isHero, resolvedTheme]);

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
