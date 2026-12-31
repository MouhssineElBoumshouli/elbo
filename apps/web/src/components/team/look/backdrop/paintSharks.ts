// team-layer: paints the sharks and koi small, then enlarges them into mosaic tiles.
import { computeDeformedSpine, type SeaCreature } from "./seaCreatures";
import { traceHammerheadSilhouette, traceKoiSilhouette } from "./silhouettes";

function paintCreatureToBuffer(
  offCtx: CanvasRenderingContext2D,
  creature: SeaCreature,
  isDark: boolean,
): void {
  const sp = computeDeformedSpine(creature);
  const s = creature.scale;
  const n = sp.x.length;

  // Layer 1: Soft underwater depth shadow slightly offset beneath the body.
  offCtx.fillStyle = isDark ? "rgba(124, 140, 174, 0.22)" : "rgba(96, 108, 128, 0.18)";
  if (creature.kind === "hammerhead") {
    traceHammerheadSilhouette(offCtx, sp, s * 1.01, 1.8 * s, 2.2 * s);
  } else {
    traceKoiSilhouette(offCtx, sp, s * 1.01, 1.4 * s, 1.8 * s);
  }

  // Layer 2: Base body & sculpted fins.
  if (creature.kind === "hammerhead") {
    offCtx.fillStyle = isDark ? "rgba(162, 176, 206, 0.72)" : "rgba(104, 114, 132, 0.72)";
    traceHammerheadSilhouette(offCtx, sp, s, 0, 0);

    // Layer 3: Sculpted darker dorsal core & shoulder ridge for realistic 3D depth.
    offCtx.lineCap = "round";
    offCtx.lineJoin = "round";
    offCtx.strokeStyle = isDark ? "rgba(210, 220, 240, 0.56)" : "rgba(44, 54, 70, 0.58)";
    offCtx.lineWidth = 3.2 * s;
    offCtx.beginPath();
    for (let i = 2; i < Math.floor(n * 0.78); i += 1) {
      if (i === 2) offCtx.moveTo(sp.x[i]!, sp.y[i]!);
      else offCtx.lineTo(sp.x[i]!, sp.y[i]!);
    }
    offCtx.stroke();

    // Subtle bright metallic highlight along the center dorsal crest & hammerhead front.
    offCtx.strokeStyle = isDark ? "rgba(236, 242, 255, 0.48)" : "rgba(182, 192, 208, 0.42)";
    offCtx.lineWidth = 1.45 * s;
    offCtx.beginPath();
    for (let i = 4; i < Math.floor(n * 0.62); i += 1) {
      if (i === 4) offCtx.moveTo(sp.x[i]!, sp.y[i]!);
      else offCtx.lineTo(sp.x[i]!, sp.y[i]!);
    }
    offCtx.stroke();

    // Darker dorsal fin silhouette crest right between the shoulders.
    offCtx.fillStyle = isDark ? "rgba(128, 144, 182, 0.65)" : "rgba(34, 42, 56, 0.62)";
    offCtx.beginPath();
    offCtx.ellipse(
      sp.x[10]!,
      sp.y[10]!,
      3.4 * s,
      1.15 * s,
      Math.atan2(sp.ty[10]!, sp.tx[10]!),
      0,
      Math.PI * 2,
    );
    offCtx.fill();
  } else {
    // Warm sand / olive-gold spotted koi body (matches the warm koi in the reference video).
    offCtx.fillStyle = isDark ? "rgba(196, 184, 152, 0.72)" : "rgba(154, 142, 114, 0.68)";
    traceKoiSilhouette(offCtx, sp, s, 0, 0);

    // Organic dark charcoal-olive koi saddle patches along the spine & flanks.
    const spots: ReadonlyArray<{
      idx: number;
      side: number;
      rx: number;
      ry: number;
      dark: boolean;
    }> = [
      { idx: 4, side: 0.2, rx: 2.3, ry: 1.9, dark: true },
      { idx: 9, side: -0.7, rx: 2.6, ry: 1.8, dark: true },
      { idx: 13, side: 0.75, rx: 2.2, ry: 1.6, dark: false },
      { idx: 18, side: -0.25, rx: 2.1, ry: 1.4, dark: true },
      { idx: 24, side: 0.3, rx: 1.6, ry: 1.1, dark: true },
    ];
    for (const spot of spots) {
      const idx = Math.min(n - 1, spot.idx);
      const sx = sp.x[idx]! + sp.px[idx]! * spot.side * s;
      const sy = sp.y[idx]! + sp.py[idx]! * spot.side * s;
      const angle = Math.atan2(sp.ty[idx]!, sp.tx[idx]!);
      offCtx.fillStyle = spot.dark
        ? isDark
          ? "rgba(232, 218, 182, 0.62)"
          : "rgba(58, 54, 42, 0.74)"
        : isDark
          ? "rgba(168, 152, 118, 0.52)"
          : "rgba(108, 96, 66, 0.65)";
      offCtx.beginPath();
      offCtx.ellipse(sx, sy, spot.rx * s, spot.ry * s, angle, 0, Math.PI * 2);
      offCtx.fill();
    }
  }
}

export function drawPixelSharksFrame(
  ctx: CanvasRenderingContext2D,
  offCtx: CanvasRenderingContext2D,
  cols: number,
  rows: number,
  width: number,
  height: number,
  school: SeaCreature[],
  cell: number,
  elapsed: number,
  isDark: boolean,
  compact: boolean,
): void {
  ctx.clearRect(0, 0, width, height);

  // Subtle sparse halftone water-ripple speckles drifting gently across the studio canvas.
  const dotAlpha = isDark ? (compact ? 0.18 : 0.1) : compact ? 0.16 : 0.09;
  ctx.fillStyle = isDark ? `rgba(182, 196, 220, ${dotAlpha})` : `rgba(88, 98, 116, ${dotAlpha})`;
  const dotStep = compact ? 3 : 4;
  for (let gy = 1; gy < rows; gy += dotStep) {
    for (let gx = 1; gx < cols; gx += dotStep) {
      const hash = ((gx * 374761393 + gy * 668265263) >>> 18) & 255;
      if (hash > 42) continue;
      const ripple = Math.sin(gx * 0.11 + gy * 0.08 - elapsed * 0.9 + hash * 0.05);
      if (ripple < 0.25) continue;
      ctx.fillRect(gx * cell + 1, gy * cell + 1, 1.5, 1.5);
    }
  }

  // Paint all smooth anatomical creatures into the low-res mosaic buffer.
  offCtx.clearRect(0, 0, cols, rows);
  for (const creature of school) {
    paintCreatureToBuffer(offCtx, creature, isDark);
  }

  // Downsample the offscreen buffer into flush mosaic squares with authentic pixelated-video tones.
  const img = offCtx.getImageData(0, 0, cols, rows).data;
  const strength = compact ? 1 : 0.52;
  const tile = cell;

  for (let gy = 0; gy < rows; gy += 1) {
    const rowBase = gy * cols * 4;
    for (let gx = 0; gx < cols; gx += 1) {
      const idx = rowBase + gx * 4;
      const rawAlpha = img[idx + 3] ?? 0;
      if (rawAlpha < 14) continue;

      // Subtle quantized per-cell luminance variation so tiles read cleanly like pixelated film.
      const grain = ((((gx * 2654435761) ^ (gy * 2246822519)) >>> 24) & 31) - 15;
      const r = Math.max(0, Math.min(255, (img[idx] ?? 0) + grain));
      const g = Math.max(0, Math.min(255, (img[idx + 1] ?? 0) + grain));
      const b = Math.max(0, Math.min(255, (img[idx + 2] ?? 0) + grain));
      const a = Math.min(0.92, (rawAlpha / 255) * strength);

      // Soft outer halo pixels get delicate sub-pixel scatter like the video's trailing wake.
      if (rawAlpha < 48 && ((gx + gy) & 1) === 1) {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a * 0.85})`;
        ctx.fillRect(
          gx * cell + cell * 0.25,
          gy * cell + cell * 0.25,
          Math.max(2, cell * 0.5),
          Math.max(2, cell * 0.5),
        );
        continue;
      }

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
      ctx.fillRect(gx * cell, gy * cell, tile, tile);
    }
  }
}
