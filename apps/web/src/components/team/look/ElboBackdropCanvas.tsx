// team-layer: Lightweight ambient canvas backdrops (Pixel Sharks & ASCII Drift).
// Pixel Sharks renders smooth anatomically sculpted hammerhead sharks and a dappled koi
// along articulated 36-joint swimming spines onto a compact offscreen buffer, then quantizes
// them into crisp mosaic tiles with subtle water-wake stippling — matching a pixelated overhead
// ocean film aesthetic while staying under ~1ms/frame.
import { useEffect, useRef } from "react";
import { useTheme } from "~/hooks/useTheme";
import { observeResize } from "~/lib/observeResize";
import { type ElboBackdropMode, useElboBackdrop, useElboBackdropAnimate } from "./backdropStyle";

type CreatureKind = "hammerhead" | "koi";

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

const SPINE_JOINTS = 36;
const ASCII_GLYPHS = ["·", ":", "~", "+", "░", "▒"] as const;

function buildCurvedSpine(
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
    angle -= curveBias * 0.022;
    x -= Math.cos(angle) * segLen;
    y -= Math.sin(angle) * segLen;
  }
  return pts;
}

function createCreatureSchool(cols: number, rows: number, compact: boolean): SeaCreature[] {
  const scaleUnit = compact ? 0.54 : 1;
  const speedUnit = compact ? 0.65 : 1;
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
      rx: 0.74,
      ry: 0.26,
      heading: -0.68,
      speed: 8.6,
      scale: 1.08,
      swimFreq: 2.9,
      wanderFreq: 0.22,
      wanderAmp: 0.24,
      turnBias: -0.04,
      seed: 0.9,
    },
    {
      kind: "hammerhead",
      rx: 0.48,
      ry: 0.72,
      heading: -1.38,
      speed: 7.4,
      scale: 0.96,
      swimFreq: 3.3,
      wanderFreq: 0.26,
      wanderAmp: 0.28,
      turnBias: 0.045,
      seed: 2.7,
    },
    {
      kind: "koi",
      rx: 0.2,
      ry: 0.26,
      heading: 0.46,
      speed: 6.4,
      scale: 0.84,
      swimFreq: 4.0,
      wanderFreq: 0.34,
      wanderAmp: 0.36,
      turnBias: 0.065,
      seed: 4.3,
    },
  ];

  return specs.map((spec) => {
    const scale = spec.scale * scaleUnit;
    // Sleek, realistic proportions: ~60 mosaic cells long for hammerheads, ~40 for koi.
    const segLen = (spec.kind === "hammerhead" ? 1.65 : 1.18) * scale;
    const headX = cols * spec.rx;
    const headY = rows * spec.ry;
    return {
      kind: spec.kind,
      heading: spec.heading,
      speed: spec.speed * speedUnit,
      scale,
      segLen,
      swimPhase: spec.seed * 1.9,
      swimFreq: spec.swimFreq,
      wanderFreq: spec.wanderFreq,
      wanderAmp: spec.wanderAmp,
      turnBias: spec.turnBias,
      seed: spec.seed,
      pts: buildCurvedSpine(headX, headY, spec.heading, segLen, Math.sign(spec.turnBias) || 1),
    };
  });
}

function stepCreature(
  creature: SeaCreature,
  dt: number,
  elapsed: number,
  cols: number,
  rows: number,
): void {
  creature.swimPhase += dt * creature.swimFreq;
  const wander =
    Math.sin(elapsed * creature.wanderFreq + creature.seed) * creature.wanderAmp +
    Math.cos(elapsed * creature.wanderFreq * 0.57 + creature.seed * 1.7) *
      (creature.wanderAmp * 0.45);
  creature.heading += (wander + creature.turnBias) * dt;

  const head = creature.pts[0];
  if (!head) return;
  head.x += Math.cos(creature.heading) * creature.speed * dt;
  head.y += Math.sin(creature.heading) * creature.speed * dt;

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

  // Wrap cleanly only once the entire body has swum past the viewport boundary.
  const pad = creature.segLen * SPINE_JOINTS * 1.05;
  let shiftX = 0;
  let shiftY = 0;
  if (head.x < -pad) shiftX = cols + pad * 2;
  else if (head.x > cols + pad) shiftX = -(cols + pad * 2);
  if (head.y < -pad) shiftY = rows + pad * 2;
  else if (head.y > rows + pad) shiftY = -(rows + pad * 2);

  if (shiftX !== 0 || shiftY !== 0) {
    for (const pt of creature.pts) {
      pt.x += shiftX;
      pt.y += shiftY;
    }
  }
}

interface DeformedSpine {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly tx: Float32Array;
  readonly ty: Float32Array;
  readonly px: Float32Array;
  readonly py: Float32Array;
}

function computeDeformedSpine(creature: SeaCreature): DeformedSpine {
  const n = creature.pts.length;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const tx = new Float32Array(n);
  const ty = new Float32Array(n);
  const px = new Float32Array(n);
  const py = new Float32Array(n);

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
    const u = i / (n - 1);
    // Real sharks hold their head steady while a traveling sine wave whips the rear torso & tail.
    const swayAmp = (creature.kind === "koi" ? 3.2 : 2.9) * creature.scale * Math.pow(u, 1.52);
    const sway = Math.sin(creature.swimPhase - u * 5.4) * swayAmp;
    const nx = -dy;
    const ny = dx;
    x[i] = cur.x + nx * sway;
    y[i] = cur.y + ny * sway;
  }

  // Recompute tangents and perpendiculars along the deformed centerline so fins align naturally.
  for (let i = 0; i < n; i += 1) {
    const iPrev = Math.max(0, i - 1);
    const iNext = Math.min(n - 1, i + 1);
    let dx = x[iPrev]! - x[iNext]!;
    let dy = y[iPrev]! - y[iNext]!;
    const len = Math.hypot(dx, dy);
    if (len < 0.0001) {
      dx = Math.cos(creature.heading);
      dy = Math.sin(creature.heading);
    } else {
      dx /= len;
      dy /= len;
    }
    tx[i] = dx;
    ty[i] = dy;
    px[i] = -dy;
    py[i] = dx;
  }

  return { x, y, tx, ty, px, py };
}

function hammerheadHalfWidth(u: number, scale: number): number {
  // Slender neck behind the cephalofoil -> streamlined torso -> long slender whip-like tail.
  if (u < 0.1) return (1.3 + u * 5.0) * scale;
  if (u < 0.26) {
    const f = (u - 0.1) / 0.16;
    return (1.8 + Math.sin(f * Math.PI * 0.5) * 1.45) * scale;
  }
  const f = (u - 0.26) / 0.74;
  return Math.max(0.24 * scale, 3.25 * Math.pow(1 - f, 1.65) * scale);
}

function koiHalfWidth(u: number, scale: number): number {
  if (u < 0.16) {
    const f = u / 0.16;
    return Math.sin(f * Math.PI * 0.5) * 2.75 * scale;
  }
  const f = (u - 0.16) / 0.84;
  return Math.max(0.22 * scale, 2.75 * Math.pow(1 - f, 1.55) * scale);
}

function traceHammerheadSilhouette(
  ctx: CanvasRenderingContext2D,
  sp: DeformedSpine,
  scale: number,
  ox: number,
  oy: number,
): void {
  const n = sp.x.length;
  const pt = (idx: number, forwardOff: number, sideOff: number): [number, number] => [
    sp.x[idx]! + ox + sp.tx[idx]! * forwardOff + sp.px[idx]! * sideOff,
    sp.y[idx]! + oy + sp.ty[idx]! * forwardOff + sp.py[idx]! * sideOff,
  ];

  // 1) Sleek sculpted hammerhead cephalofoil (slim arched bow with clean neck separation).
  ctx.beginPath();
  const [noseX, noseY] = pt(0, 1.1 * scale, 0);
  const [lFrontX, lFrontY] = pt(0, 0.85 * scale, 4.4 * scale);
  const [lTipX, lTipY] = pt(0, -0.35 * scale, 6.9 * scale);
  const [lBackX, lBackY] = pt(0, -2.0 * scale, 6.2 * scale);
  const [lNeckX, lNeckY] = pt(2, -0.1 * scale, 1.5 * scale);
  const [rNeckX, rNeckY] = pt(2, -0.1 * scale, -1.5 * scale);
  const [rBackX, rBackY] = pt(0, -2.0 * scale, -6.2 * scale);
  const [rTipX, rTipY] = pt(0, -0.35 * scale, -6.9 * scale);
  const [rFrontX, rFrontY] = pt(0, 0.85 * scale, -4.4 * scale);

  ctx.moveTo(noseX, noseY);
  ctx.quadraticCurveTo(lFrontX, lFrontY, lTipX, lTipY);
  ctx.quadraticCurveTo(
    lTipX + (lBackX - lTipX) * 0.6,
    lTipY + (lBackY - lTipY) * 0.6,
    lBackX,
    lBackY,
  );
  ctx.quadraticCurveTo(
    pt(1, -1.2 * scale, 3.0 * scale)[0],
    pt(1, -1.2 * scale, 3.0 * scale)[1],
    lNeckX,
    lNeckY,
  );
  ctx.lineTo(rNeckX, rNeckY);
  ctx.quadraticCurveTo(
    pt(1, -1.2 * scale, -3.0 * scale)[0],
    pt(1, -1.2 * scale, -3.0 * scale)[1],
    rBackX,
    rBackY,
  );
  ctx.quadraticCurveTo(
    rTipX + (rBackX - rTipX) * 0.6,
    rTipY + (rBackY - rTipY) * 0.6,
    rTipX,
    rTipY,
  );
  ctx.quadraticCurveTo(rFrontX, rFrontY, noseX, noseY);
  ctx.closePath();
  ctx.fill();

  // 2) Slender swept-back scythe pectoral fins.
  const pecFront = 6;
  const pecMid = 10;
  const pecBack = 11;
  for (const side of [-1, 1] as const) {
    const [rootFX, rootFY] = pt(pecFront, 0.4 * scale, side * 1.9 * scale);
    const [leadCX, leadCY] = pt(pecFront, -2.6 * scale, side * 6.8 * scale);
    const [tipX, tipY] = pt(pecMid, -4.2 * scale, side * 10.6 * scale);
    const [trailCX, trailCY] = pt(pecBack, -0.8 * scale, side * 4.8 * scale);
    const [rootBX, rootBY] = pt(pecBack, 0, side * 2.0 * scale);
    ctx.beginPath();
    ctx.moveTo(rootFX, rootFY);
    ctx.quadraticCurveTo(leadCX, leadCY, tipX, tipY);
    ctx.quadraticCurveTo(trailCX, trailCY, rootBX, rootBY);
    ctx.closePath();
    ctx.fill();
  }

  // 3) Small swept pelvic fins.
  const pelFront = 18;
  const pelBack = 21;
  for (const side of [-1, 1] as const) {
    const [rootFX, rootFY] = pt(pelFront, 0, side * 1.15 * scale);
    const [tipX, tipY] = pt(pelBack, -1.8 * scale, side * 4.1 * scale);
    const [rootBX, rootBY] = pt(pelBack, 0, side * 0.85 * scale);
    ctx.beginPath();
    ctx.moveTo(rootFX, rootFY);
    ctx.quadraticCurveTo(
      pt(pelFront + 1, -1.1 * scale, side * 3.0 * scale)[0],
      pt(pelFront + 1, -1.1 * scale, side * 3.0 * scale)[1],
      tipX,
      tipY,
    );
    ctx.quadraticCurveTo(
      pt(pelBack, -0.4 * scale, side * 2.1 * scale)[0],
      pt(pelBack, -0.4 * scale, side * 2.1 * scale)[1],
      rootBX,
      rootBY,
    );
    ctx.closePath();
    ctx.fill();
  }

  // 4) Continuous streamlined torso polygon from neck to caudal peduncle.
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const w = hammerheadHalfWidth(u, scale);
    const lx = sp.x[i]! + ox + sp.px[i]! * w;
    const ly = sp.y[i]! + oy + sp.py[i]! * w;
    if (i === 0) ctx.moveTo(lx, ly);
    else ctx.lineTo(lx, ly);
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const u = i / (n - 1);
    const w = hammerheadHalfWidth(u, scale);
    const rx = sp.x[i]! + ox - sp.px[i]! * w;
    const ry = sp.y[i]! + oy - sp.py[i]! * w;
    ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.fill();

  // 5) Long, graceful asymmetric whip-crescent caudal (tail) fin.
  const tailBase = n - 3;
  const tailTip = n - 1;
  const [tbX, tbY] = pt(tailBase, 0.3 * scale, 0);
  const [upperTipX, upperTipY] = pt(tailTip, -9.2 * scale, 5.2 * scale);
  const [upperCtrlX, upperCtrlY] = pt(tailBase, -4.0 * scale, 3.6 * scale);
  const [notchX, notchY] = pt(tailTip, -2.0 * scale, 0.1 * scale);
  const [lowerTipX, lowerTipY] = pt(tailTip, -4.6 * scale, -3.4 * scale);
  const [lowerCtrlX, lowerCtrlY] = pt(tailBase, -2.2 * scale, -2.5 * scale);

  ctx.beginPath();
  ctx.moveTo(tbX, tbY);
  ctx.quadraticCurveTo(upperCtrlX, upperCtrlY, upperTipX, upperTipY);
  ctx.quadraticCurveTo(
    pt(tailTip, -4.0 * scale, 1.8 * scale)[0],
    pt(tailTip, -4.0 * scale, 1.8 * scale)[1],
    notchX,
    notchY,
  );
  ctx.quadraticCurveTo(
    pt(tailTip, -2.6 * scale, -1.5 * scale)[0],
    pt(tailTip, -2.6 * scale, -1.5 * scale)[1],
    lowerTipX,
    lowerTipY,
  );
  ctx.quadraticCurveTo(lowerCtrlX, lowerCtrlY, tbX, tbY);
  ctx.closePath();
  ctx.fill();
}

function traceKoiSilhouette(
  ctx: CanvasRenderingContext2D,
  sp: DeformedSpine,
  scale: number,
  ox: number,
  oy: number,
): void {
  const n = sp.x.length;
  const pt = (idx: number, forwardOff: number, sideOff: number): [number, number] => [
    sp.x[idx]! + ox + sp.tx[idx]! * forwardOff + sp.px[idx]! * sideOff,
    sp.y[idx]! + oy + sp.ty[idx]! * forwardOff + sp.py[idx]! * sideOff,
  ];

  // Delicate rounded fan pectoral fins.
  const pecFront = 6;
  const pecBack = 12;
  for (const side of [-1, 1] as const) {
    const [rootFX, rootFY] = pt(pecFront, 0.2 * scale, side * 2.2 * scale);
    const [outerX, outerY] = pt(pecFront + 2, -1.6 * scale, side * 7.2 * scale);
    const [backX, backY] = pt(pecBack, -1.8 * scale, side * 5.2 * scale);
    const [rootBX, rootBY] = pt(pecBack, 0, side * 1.9 * scale);
    ctx.beginPath();
    ctx.moveTo(rootFX, rootFY);
    ctx.bezierCurveTo(
      pt(pecFront, -0.4 * scale, side * 6.0 * scale)[0],
      pt(pecFront, -0.4 * scale, side * 6.0 * scale)[1],
      outerX,
      outerY,
      backX,
      backY,
    );
    ctx.quadraticCurveTo(
      pt(pecBack, -0.6 * scale, side * 3.4 * scale)[0],
      pt(pecBack, -0.6 * scale, side * 3.4 * scale)[1],
      rootBX,
      rootBY,
    );
    ctx.closePath();
    ctx.fill();
  }

  // Sleek organic teardrop koi torso.
  ctx.beginPath();
  const [snoutX, snoutY] = pt(0, 1.6 * scale, 0);
  ctx.moveTo(snoutX, snoutY);
  for (let i = 1; i < n; i += 1) {
    const u = i / (n - 1);
    const w = koiHalfWidth(u, scale);
    ctx.lineTo(sp.x[i]! + ox + sp.px[i]! * w, sp.y[i]! + oy + sp.py[i]! * w);
  }
  for (let i = n - 1; i >= 1; i -= 1) {
    const u = i / (n - 1);
    const w = koiHalfWidth(u, scale);
    ctx.lineTo(sp.x[i]! + ox - sp.px[i]! * w, sp.y[i]! + oy - sp.py[i]! * w);
  }
  ctx.closePath();
  ctx.fill();

  // Flowing twin-lobe translucent koi tail.
  const tb = n - 3;
  const tt = n - 1;
  const [tbX, tbY] = pt(tb, 0.3 * scale, 0);
  const [lTailX, lTailY] = pt(tt, -5.8 * scale, 4.1 * scale);
  const [rTailX, rTailY] = pt(tt, -5.4 * scale, -3.9 * scale);
  const [midX, midY] = pt(tt, -2.4 * scale, 0);
  ctx.beginPath();
  ctx.moveTo(tbX, tbY);
  ctx.quadraticCurveTo(
    pt(tb, -2.5 * scale, 3.2 * scale)[0],
    pt(tb, -2.5 * scale, 3.2 * scale)[1],
    lTailX,
    lTailY,
  );
  ctx.quadraticCurveTo(
    pt(tt, -3.4 * scale, 1.4 * scale)[0],
    pt(tt, -3.4 * scale, 1.4 * scale)[1],
    midX,
    midY,
  );
  ctx.quadraticCurveTo(
    pt(tt, -3.2 * scale, -1.4 * scale)[0],
    pt(tt, -3.2 * scale, -1.4 * scale)[1],
    rTailX,
    rTailY,
  );
  ctx.quadraticCurveTo(
    pt(tb, -2.4 * scale, -3.1 * scale)[0],
    pt(tb, -2.4 * scale, -3.1 * scale)[1],
    tbX,
    tbY,
  );
  ctx.closePath();
  ctx.fill();
}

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

function drawPixelSharksFrame(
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
  isHero: boolean,
  compact: boolean,
): void {
  ctx.clearRect(0, 0, width, height);

  // Subtle sparse halftone water-ripple speckles drifting gently across the studio canvas.
  const dotAlpha = isDark ? (isHero ? 0.18 : 0.1) : isHero ? 0.16 : 0.09;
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
  const strength = isHero ? 1 : 0.52;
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
  }, [active, animate, backdrop, compact, isHero, resolvedTheme]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-elbo-backdrop-canvas={backdrop}
      className="pointer-events-none absolute inset-0 z-0 size-full select-none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}
