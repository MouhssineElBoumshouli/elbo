// team-layer: draws Elbo's still dotted world map (the "navy map" look) once, as two WebP files.
// Land comes from Natural Earth's 110m land outline (public domain), the world-atlas package:
//   curl -sSfLo land-110m.json https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json
//   node team/scripts/make-map.mjs land-110m.json
// Output: apps/web/src/components/team/look/map-dark.webp and map-light.webp (transparent).
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";

const root = NodePath.resolve(import.meta.dirname, "../..");
const require = NodeModule.createRequire(NodePath.join(root, "scripts/package.json"));
const sharp = require("sharp");

const [topologyPath] = process.argv.slice(2);
if (!topologyPath) throw new Error("Pass the path of land-110m.json.");
const topology = JSON.parse(NodeFS.readFileSync(topologyPath, "utf8"));

// Twice the CSS size navy.css shows it at (1920×1040), so a 2× screen copies it without scaling.
const WIDTH = 3840;
const HEIGHT = 2080;
const STEP = 13; // pixels between dot centres
const NORTH = 80;
const SOUTH = -58;

/** TopoJSON arcs, delta-decoded and scaled to longitude and latitude. */
function decodeArcs({ arcs, transform }) {
  const [sx, sy] = transform.scale;
  const [tx, ty] = transform.translate;
  return arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  });
}

function ringOf(indexes, arcs) {
  const ring = [];
  for (const index of indexes) {
    const arc = index >= 0 ? arcs[index] : [...arcs[~index]].reverse();
    ring.push(...(ring.length === 0 ? arc : arc.slice(1)));
  }
  return ring;
}

const arcs = decodeArcs(topology);
const polygons = topology.objects.land.geometries.flatMap((geometry) =>
  geometry.type === "Polygon" ? [geometry.arcs] : geometry.arcs,
);
/** Longitudes made continuous: a ring crossing the date line (Russia) jumps 180 → -180. */
function unwrap(ring) {
  let shift = 0;
  return ring.map(([x, y], i) => {
    if (i > 0) {
      const previous = ring[i - 1][0];
      if (x - previous > 180) shift -= 360;
      else if (previous - x > 180) shift += 360;
    }
    return [x + shift, y];
  });
}

const rings = polygons.flatMap((polygon) => polygon.map((ring) => unwrap(ringOf(ring, arcs))));

function insideRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Even-odd over every ring: holes (lakes) cancel their outer ring.
const insideAny = (point) =>
  rings.reduce((inside, ring) => (insideRing(point, ring) ? !inside : inside), false);
const isLand = ([x, y]) => [x, x + 360, x - 360].some((lon) => insideAny([lon, y]));

/** A steady pseudo-random number per dot, so every run draws the same map. */
const noise = (col, row) => {
  const n = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

function dots() {
  const out = [];
  for (let row = 0; row * STEP < HEIGHT; row += 1) {
    for (let col = 0; col * STEP < WIDTH; col += 1) {
      const x = col * STEP + STEP / 2;
      const y = row * STEP + STEP / 2;
      const lon = (x / WIDTH) * 360 - 180;
      const lat = NORTH - (y / HEIGHT) * (NORTH - SOUTH);
      if (!isLand([lon, lat])) continue;
      const n = noise(col, row);
      // Three brightness levels: most dots dim, some brighter, a few bright.
      const level = n > 0.93 ? 1 : n > 0.7 ? 0.62 : 0.34;
      out.push({ x, y, level });
    }
  }
  return out;
}

const all = dots();

async function write(file, color) {
  const circles = all
    .map(
      ({ x, y, level }) =>
        `<circle cx="${x}" cy="${y}" r="${level === 1 ? 3.3 : 2.7}" fill-opacity="${level}"/>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><g fill="${color}">${circles}</g></svg>`;
  const target = NodePath.join(root, "apps/web/src/components/team/look", file);
  await sharp(Buffer.from(svg)).webp({ lossless: true, effort: 6 }).toFile(target);
  console.log(`${target}: ${all.length} dots, ${NodeFS.statSync(target).size} bytes`);
}

await write("map-dark.webp", "#5fd3df");
await write("map-light.webp", "#15355b");
