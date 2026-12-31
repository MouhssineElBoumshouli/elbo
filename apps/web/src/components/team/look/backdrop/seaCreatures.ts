// team-layer: the Pixel Sharks backdrop's animals and how they swim: a chain of joints that follows
// the head, bent by a travelling wave. Positions are in mosaic cells.

type CreatureKind = "hammerhead" | "koi";

interface SpinePoint {
  x: number;
  y: number;
}

export interface SeaCreature {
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

export function createCreatureSchool(cols: number, rows: number, compact: boolean): SeaCreature[] {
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

export function stepCreature(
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

export interface DeformedSpine {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly tx: Float32Array;
  readonly ty: Float32Array;
  readonly px: Float32Array;
  readonly py: Float32Array;
}

export function computeDeformedSpine(creature: SeaCreature): DeformedSpine {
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
