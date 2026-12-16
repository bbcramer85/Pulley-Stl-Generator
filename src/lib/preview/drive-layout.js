import { beltGeometry } from "../flat-belt.js";

const clamp = (n, low, high) => Math.min(high, Math.max(n, low));
const diameter = value => Number.isFinite(value) && value > 0 ? value : 0;

export const inch = .114;
export const maxSpacing = 240;
export const maxOffset = 120;
const eighth = n => Math.round(n * 8) / 8;

// X runs along the skid, Z runs along each shaft. Both pulleys of one
// belt must share a plane. Adjacent hubs need separate positions on a shaft.
const tractorWheel = value => clamp(diameter(value) * inch/2, .95, 1.65);
const engineHeight = 2.21;
const horizontal = (distance, drop) => Math.sqrt(Math.max(0, distance**2 - drop**2));

export function platformPlan(stages, tractor = false, wheelDiaIn = 24) {
  let x = 0, previous;
  // The first tractor belt runs from the raised engine to axle height.
  const slopeIndex = tractor ? stages.findIndex(s => s.type === "belt") : -1;
  const singleStage = stages.filter(s => s.id !== "axle").length === 1;
  return stages.map((stage, i) => {
    const a = diameter(stage.driver), b = diameter(stage.driven);
    const gear = stage.type === "gear";
    const nominal = (a+b)/2;
    const drop = i === slopeIndex ? (engineHeight - tractorWheel(wheelDiaIn))/inch : 0;
    const min = Math.ceil(Math.max(nominal + .5, drop + .5)*8)/8;
    const requested = stage.centers ?? (singleStage ? 39.5 : tractor ? 22 : 25);
    const centers = gear ? nominal : Math.max(min, requested);
    const outboard = stage.id === "axle" && previous != null;
    let offset = outboard ? previous + 5 : clamp(stage.offset ?? (i % 2)*6, 0, maxOffset);
    if (previous != null && Math.abs(offset-previous) < 5) {
      offset = previous + 5 <= maxOffset ? previous + 5 : previous - 5;
    }
    const span = previous == null ? 0 : Math.abs(offset-previous);
    previous = offset;
    const run = horizontal(centers, drop);
    x += run;
    // Exact tangent lengths plus wrap arcs at the entered running diameters.
    const length = gear || !a || !b ? null : beltGeometry(a, b, centers, stage.twisted).length;
    return { id:stage.id, gear, centers, offset, x, run, drop, span, min, length,
      adjusted: !gear && (centers !== requested || (stage.offset != null && offset !== stage.offset)) };
  });
}

export function moveReduction(plan, index, dx, dz) {
  const row = plan[index];
  const next = plan[index+1];
  const limit = next && !next.gear
    ? Math.hypot(row.run + next.run - horizontal(next.min, next.drop), row.drop)
    : maxSpacing;
  const distance = Math.hypot(Math.max(0,row.run + dx), row.drop);
  const centers = dx ? clamp(eighth(distance), row.min, Math.min(limit, maxSpacing)) : row.centers;
  const offset = dz ? clamp(eighth(row.offset + dz), 0, maxOffset) : row.offset;
  const changes = { [row.id]: { centers, offset } };
  // Keep the next shaft stationary when sliding an intermediate reduction.
  if (dx && next && !next.gear) {
    const remaining = next.run + row.run - horizontal(centers, row.drop);
    changes[next.id] = { centers: clamp(eighth(Math.hypot(remaining, next.drop)), next.min, maxSpacing) };
  }
  return changes;
}

// Both layouts use the same inch scale, with small and oversized wheels
// constrained for readability in the 3D preview.
export function driveLayout(stages, tractor, wheelDiaIn) {
  const wheel = tractorWheel(wheelDiaIn);
  const height = tractor ? wheel : 1.65;
  const plan = platformPlan(stages, tractor, wheelDiaIn);
  const runs = [];
  let x = 0;
  let y = tractor && stages.some(s => s.type === "belt") ? engineHeight : height;
  for (const [i, stage] of stages.entries()) {
    const a = diameter(stage.driver), b = diameter(stage.driven);
    const gear = stage.type === "gear";
    const scale = inch/2;
    const r = clamp(a * scale, gear ? .09 : .18, height - .31);
    const s = clamp(b * scale, gear ? .09 : .18, height - .31);
    const gap = gear ? r + s
      : Math.max(horizontal(r+s+.03, y-height), Math.min(maxSpacing,plan[i].run)*inch);
    const z = plan[i].offset * inch;
    const endY = gear ? y : height;
    runs.push({ id: stage.id, x, end: x + gap, y, endY, z, r, s, gear, twisted: stage.twisted });
    x += gap;
    y = endY;
  }
  return { runs, wheel, height, end: x || 4.5 };
}

// End points of both external or internal common tangents, with arcs around the rims.
export function beltPath({ x, end, r, s, twisted }) {
  const side = twisted ? -1 : 1;
  const angle = Math.acos((r - side * s) / (end - x));
  const points = [];
  function wrap(center, radius, from, to) {
    for (let i = 0; i <= 36; i++) {
      const a = from + (to - from) * i / 36;
      points.push([center + radius * Math.cos(a), radius * Math.sin(a)]);
    }
  }
  wrap(x, r, angle, 2 * Math.PI - angle);
  const start = (twisted ? Math.PI : 0) - angle;
  // Both layouts wrap around the outside of the driven pulley through angle zero.
  wrap(end, s, start, -start);
  points.push(points[0]);
  return points;
}
