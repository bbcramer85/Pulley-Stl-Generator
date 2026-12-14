const clamp = (n, low, high) => Math.min(high, Math.max(n, low));
const diameter = value => Number.isFinite(value) && value > 0 ? value : 0;

export const inch = .114;
export const maxSpacing = 240;
export const maxOffset = 120;
const eighth = n => Math.round(n * 8) / 8;

// X runs along the skid, Z runs along each shaft. Both pulleys of one
// belt must share a plane. Adjacent hubs need separate positions on a shaft.
export function platformPlan(stages) {
  let x = 0, previous;
  return stages.map((stage, i) => {
    const a = diameter(stage.driver), b = diameter(stage.driven);
    const gear = stage.type === "gear";
    const nominal = (a+b)/2;
    const min = Math.ceil((nominal + .5)*8)/8;
    const requested = stage.centers ?? (stages.length === 1 ? 39.5 : 25);
    const centers = gear ? nominal : Math.max(min, requested);
    let offset = clamp(stage.offset ?? (i % 2)*6, 0, maxOffset);
    if (previous != null && Math.abs(offset-previous) < 5) {
      offset = previous + 5 <= maxOffset ? previous + 5 : previous - 5;
    }
    const span = previous == null ? 0 : Math.abs(offset-previous);
    previous = offset;
    x += centers;
    // Exact tangent lengths plus wrap arcs at the entered running diameters.
    const delta = (stage.twisted ? a+b : a-b)/2;
    const length = gear || !a || !b ? null : 2*Math.sqrt(centers**2-delta**2)
      + Math.PI*nominal + 2*delta*Math.asin(delta/centers);
    return { id:stage.id, gear, centers, offset, x, span, min, length,
      adjusted: !gear && (centers !== requested || (stage.offset != null && offset !== stage.offset)) };
  });
}

export function moveReduction(plan, index, dx, dz) {
  const row = plan[index];
  const next = plan[index+1];
  const limit = next && !next.gear ? row.centers + next.centers - next.min : maxSpacing;
  const centers = dx ? clamp(eighth(row.centers + dx), row.min, Math.min(limit, maxSpacing)) : row.centers;
  const offset = dz ? clamp(eighth(row.offset + dz), 0, maxOffset) : row.offset;
  const changes = { [row.id]: { centers, offset } };
  // Keep the next shaft stationary when sliding an intermediate reduction.
  if (next && !next.gear) {
    changes[next.id] = { centers: clamp(next.centers + row.centers - centers, next.min, maxSpacing) };
  }
  return changes;
}

// The tractor is illustrative. Mixer centers and offsets share an inch scale.
export function driveLayout(stages, tractor, wheelDiaIn) {
  const wheel = clamp(diameter(wheelDiaIn) * .057, .95, 1.65);
  const height = tractor ? wheel : 1.65;
  const plan = platformPlan(stages);
  const runs = [];
  let x = 0;
  let y = tractor && stages.some(s => s.type === "belt") ? 2.21 : height;
  for (const [i, stage] of stages.entries()) {
    const a = diameter(stage.driver), b = diameter(stage.driven);
    const gear = stage.type === "gear";
    const scale = gear && tractor ? .67 / Math.max(a, b, .01) : inch/2;
    const r = clamp(a * scale, gear ? .09 : .18, height - .31);
    const s = clamp(b * scale, gear ? .09 : .18, height - .31);
    const gap = gear ? r + s : tractor ? Math.max(r + s + .65, stages.length === 1 ? 4.5 : 2.85)
      : Math.max((r+s)+.03,Math.min(maxSpacing,plan[i].centers)*inch);
    const z = tractor ? i % 2 * .58 : plan[i].offset * inch;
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
  wrap(end, s, start, (twisted ? 2 * Math.PI : 0) - start);
  points.push(points[0]);
  return points;
}
