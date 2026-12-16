import { ShapeUtils } from "three";
import { Font } from "three/addons/loaders/FontLoader.js";
import { loadManifoldModule } from "./manifold-union.js";
import { solidTriangles } from "./solid-triangles.js";

async function typeface(style) {
  const data = style === "Classic serif"
    ? await import("three/examples/fonts/droid/droid_serif_bold.typeface.json", import.meta.env ? undefined : { with: { type: "json" } })
    : await import("three/examples/fonts/droid/droid_sans_bold.typeface.json", import.meta.env ? undefined : { with: { type: "json" } });
  return new Font(data.default);
}

// Map each contour onto an annulus. Reverse the lower arc so both lines read left to right.
function inscription(font, text, mid, bandHeight, side) {
  let advance = 0;
  const contours = [];
  for (const char of text.trim().normalize("NFC")) {
    const glyph = font.data.glyphs[char];
    if (!glyph || (!glyph.o && char !== " ")) throw new Error('Choose another character for “' + char + '”.');
    for (const shape of font.generateShapes(char, 1)) {
      const { shape: outline, holes } = shape.extractPoints(6);
      for (const path of [outline, ...holes]) {
        if (ShapeUtils.isClockWise(path) === (path === outline)) path.reverse();
        contours.push(path.map(p => [p.x + advance, p.y]));
      }
    }
    advance += glyph.ha / font.data.resolution + 0.075;
  }
  if (!contours.length) return null;
  const points = contours.flat();
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const bottom = Math.min(...ys), top = Math.max(...ys);
  const scale = Math.min(bandHeight / Math.max(1, top - bottom), mid * 2.62 / (right - left));
  const polygons = contours.map(path => path.map(([x, y]) => {
    const angle = (x - (left + right) / 2) * scale / mid;
    const r = mid + side * (y - (top + bottom) / 2) * scale;
    return [r * Math.sin(angle), side * r * Math.cos(angle)];
  }));
  return { polygons, height: scale * (top - bottom) };
}

// Sweep a rounded section through concentric stations. The back stays on the
// print bed. Both sides flare and the front rises into the hub and rim.
function roundedSpoke(module, hub, inner, width, depth, curved, count) {
  const span = inner - hub;
  const height = depth * 0.68;
  const edge = Math.min(width * 0.34, height * 0.64);
  const fillet = Math.min(width * 0.83, span * 0.24, inner * Math.PI / count * 0.42);
  const rise = Math.min(fillet, depth - height);
  const overlap = Math.min(hub * 0.08, fillet * 0.24);
  const start = hub - span * 0.12;
  const bendRadius = Math.max(span * 1.43, width * 2.5, hub * 0.85);
  const center = Math.hypot(start, bendRadius);
  const vertices = [], indices = [];

  // Intersect a station with a straight line or a constant-width offset arc.
  function angle(r, offset) {
    if (!curved) return Math.asin(offset / r);
    const cosine = (r*r + center*center - (bendRadius-offset)**2) / (2*r*center);
    return Math.atan2(bendRadius, start) - Math.acos(Math.max(-1, Math.min(1, cosine)));
  }

  function station(r, blend) {
    const low = angle(r, -width/2), high = angle(r, width/2);
    // Keep adjacent flares apart, including the short overlap buried in the hub.
    const flare = blend * Math.min(fillet/r, Math.max(0, Math.PI/count - (high-low)/2) * 0.90);
    const left = low - flare, right = high + flare;
    const top = height + blend * rise;
    const round = edge * (1 - 0.65 * blend);
    const inset = (high-low) * round / width;
    const point = (a, z) => vertices.push(r*Math.cos(a), r*Math.sin(a), z);
    // Trace the perimeter counterclockwise in the tangential/height plane.
    for (let i = 0; i <= 12; i++) point(left + (right-left)*i/12, 0);
    for (let i = 0; i <= 8; i++) {
      const a = i * Math.PI / 16;
      point(right - inset*(1-Math.cos(a)), top - round*(1-Math.sin(a)));
    }
    for (let i = 1; i < 12; i++) point(right-inset - (right-left-2*inset)*i/12, top);
    for (let i = 0; i <= 8; i++) {
      const a = i * Math.PI / 16;
      point(left + inset*(1-Math.sin(a)), top - round*(1-Math.cos(a)));
    }
  }

  // Sample the quarter-circle ends more densely near the tangency points.
  station(hub-overlap, 1);
  const sides = vertices.length / 3;
  for (let i = 1; i <= 12; i++) {
    const a = i * Math.PI / 24;
    station(hub + fillet*(1-Math.cos(a)), 1-Math.sin(a));
  }
  const steps = curved ? 32 : 8;
  for (let i = 1; i < steps; i++) station(hub + fillet + (span-2*fillet)*i/steps, 0);
  for (let i = 12; i >= 1; i--) {
    const a = i * Math.PI / 24;
    station(inner - fillet*(1-Math.cos(a)), 1-Math.sin(a));
  }
  station(inner+overlap, 1);

  const end = vertices.length/3 - sides;
  for (let row = 0; row < end; row += sides) {
    for (let i = 0; i < sides; i++) {
      const a = row+i, b = row+(i+1)%sides;
      indices.push(a, b, b+sides, a, b+sides, a+sides);
    }
  }
  // Cap with short chords. A single fan spanning the arc can cut back
  // through the inner wall of the rim and leave enclosed air pockets.
  for (const row of [0, end]) {
    function cap(a, b, c) {
      if (row) indices.push(row+a, row+b, row+c);
      else indices.push(a, c, b);
    }
    const topLeft = 33; // 12 bottom segments, 9 right points, 12 top segments
    for (let i = 0; i < 12; i++) {
      cap(i, i+1, topLeft-i);
      cap(i+1, topLeft-i-1, topLeft-i);
    }
    for (let i = 0; i < 8; i++) {
      cap(12, 13+i, 14+i);
      cap(0, topLeft+i, topLeft+i+1);
    }
  }
  return module.Manifold.ofMesh(new module.Mesh({
    numProp: 3, vertProperties: new Float32Array(vertices), triVerts: new Uint32Array(indices),
  }));
}

export async function buildFlywheel(p, module) {
  module ??= await loadManifoldModule();
  const { Manifold } = module;
  const font = await typeface(p.lettering);
  const r = p.diameter * 12.7;
  const depth = p.rimDepth * 25.4;
  const rimWidth = p.rimWidth * 25.4;
  const spokeWidth = p.spokeWidth * 25.4;
  const inner = r - rimWidth;
  // Wide, closely spaced spokes need enough hub circumference for separate roots.
  const hub = Math.max(0.195*r, 0.59*spokeWidth / Math.sin(Math.PI/p.spokeCount));
  const mid = r - 0.55 * rimWidth;
  const bandHeight = 0.51 * rimWidth;
  const relief = 1.2;
  const lines = [inscription(font, p.topText, mid, bandHeight, 1), inscription(font, p.bottomText, mid, bandHeight, -1)].filter(Boolean);
  const owned = [];
  const keep = solid => { owned.push(solid); return solid; };
  const shift = (solid, ...xyz) => keep(solid.translate(xyz));
  const cylinder = (radius, height, n = 192) => keep(Manifold.cylinder(height, radius, radius, n));
  const ring = (outer, inner, height) => keep(cylinder(outer*r, height).subtract(cylinder(inner*r, height+1)));
  const union = solids => keep(Manifold.union(solids));
  const box = (w, d, h, z) => shift(keep(Manifold.cube([w, d, h])), -w/2, -d/2, z);
  try {
    const body = [
      ring(1, inner/r, depth), ring(hub/r, 0.077, depth),
      ring(0.148, 0.077, depth + relief), ring((inner + 0.11*rimWidth)/r, inner/r, depth + relief),
    ];
    const spoke = keep(roundedSpoke(module, hub, inner, spokeWidth, depth, p.sweep === "Curved", p.spokeCount));
    for (let i = 0; i < p.spokeCount; i++) {
      body.push(keep(spoke.rotate([0, 0, i*360/p.spokeCount])));
    }
    for (const line of lines) {
      body.push(shift(keep(Manifold.extrude(line.polygons, relief + 0.4)), 0, 0, depth - 0.4));
    }
    if (lines.length) {
      for (const x of [-mid, mid]) {
        body.push(shift(cylinder(0.12*rimWidth, relief + 0.4, 6), x, 0, depth - 0.4));
      }
    }
    const wheel = keep(keep(union(body).asOriginal()).simplify(0.002));
    const exportTriangles = solidTriangles(wheel);
    const previewParts = { enamel: [], brass: [], stand: [], trim: [] };
    const foot = p.deskBase ? 0.07*r : 0;
    const upright = shift(keep(wheel.rotate([90, 0, 0])), 0, depth/2, r + foot);
    for (const tri of solidTriangles(upright)) {
      const raised = [tri.a, tri.b, tri.c].every(v => v[1]*25.4 <= -depth/2 + 0.01)
        && [tri.a, tri.b, tri.c].some(v => v[1]*25.4 < -depth/2 - 0.01);
      previewParts[raised ? "brass" : "enamel"].push(tri);
    }
    let standTriangles;
    const derived = { diameter: 2*r, rimWidth, depth, spokeWidth, textHeight: lines.length ? Math.min(...lines.map(l => l.height)) : 0 };
    if (p.deskBase) {
      const slotWidth = depth + p.clearance * 25.4;
      const w = 1.48*r, d = Math.max(0.62*r, slotWidth + 0.32*r);
      // Leave the outer 29.5% of the rim clear of lettering for the stand.
      const seat = Math.min(0.08*r, 0.27*rimWidth);
      const top = foot + seat;
      const plinth = union([box(w, d, 0.045*r, 0), box(w-0.06*r, d-0.06*r, 0.025*r, 0.04*r),
        box(w-0.12*r, d-0.12*r, top - 0.06*r, 0.06*r)]);
      const slot = box(2*Math.sqrt(2*r*seat-seat*seat) + 1, slotWidth, seat + 1, foot);
      const base = keep(plinth.subtract(slot));
      standTriangles = solidTriangles(base);
      for (const tri of standTriangles) {
        const z = (tri.a[2]+tri.b[2]+tri.c[2])*25.4/3;
        previewParts[z > 0.045*r && z < 0.065*r ? "trim" : "stand"].push(tri);
      }
      Object.assign(derived, { baseWidth: w, baseDepth: d });
    }
    return { derived, previewParts, triangles: Object.values(previewParts).flat(), exportTriangles, standTriangles,
      previewColors: { enamel: 0x195347, brass: 0xf0bc64, stand: 0x353338, trim: 0xc7974e },
      fileSuffix: "wheel" };
  } finally {
    owned.reverse().forEach(solid => solid.delete());
  }
}
