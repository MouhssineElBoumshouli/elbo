// team-layer: outlines of the Pixel Sharks backdrop's animals, traced along a bent spine.
import type { DeformedSpine } from "./seaCreatures";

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

export function traceHammerheadSilhouette(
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

export function traceKoiSilhouette(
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
