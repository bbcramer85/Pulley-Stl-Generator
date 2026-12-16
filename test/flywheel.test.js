import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import init from "../public/vendor/manifold/manifold.js";
import { flywheel } from "../src/lib/flywheel.js";
import { buildFlywheel } from "../src/lib/flywheel-geometry.js";
import { analyzeMeshConnectivity } from "../src/lib/manifold-union.js";
import { prepareModelDownload } from "../src/lib/download.js";
import { partState, sharePath, readDesign, restoreDesign } from "../src/lib/share.js";

const module = await init();
module.setup();
function readPart(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = data.getUint32(80, true);
  const point = offset => [0,4,8].map(i => data.getFloat32(offset+i, true));
  const triangles = Array.from({ length: count }, (_, i) => {
    const start = 96 + 50*i;
    return { a: point(start), b: point(start+12), c: point(start+24) };
  });
  assert.deepEqual(analyzeMeshConnectivity(triangles, 1), {
    componentCount: 1, openEdgeCount: 0, nonManifoldEdgeCount: 0,
  });
  const vertices = triangles.flatMap(t => [t.a,t.b,t.c]);
  assert.ok(vertices.every(v => v[2] >= 0));
  assert.ok(triangles.some(t => t.a[2] === 0 && t.b[2] === 0 && t.c[2] === 0));
  return vertices;
}

for (const changes of [
  {}, { diameter: 3, rimWidth: 0.9, spokeWidth: 0.375, topText: "", bottomText: "" },
  { topText: "", bottomText: "", deskBase: false, diameter: 3, spokeCount: 3 },
  { topText: "José & Zoë", bottomText: "2026", diameter: 12, lettering: "Bold sans", sweep: "Straight", spokeCount: 12 },
  { topText: "WWW".repeat(8), bottomText: "O'Brien", diameter: 3, spokeCount: 12, spokeWidth: 0.18 },
  { diameter: 3, rimDepth: 1.5, rimWidth: 0.25, spokeWidth: 0.35, sweep: "Straight" },
  { diameter: 5.375, rimWidth: 1.375, sweep: "Straight" },
  { diameter: 5.375, rimDepth: 0.25, rimWidth: 0.75, spokeWidth: 0.3125, sweep: "Straight" },
]) {
  test("flywheel STL " + JSON.stringify(changes), async () => {
    const params = { ...flywheel.defaults, ...changes };
    assert.deepEqual(flywheel.validate(params).warnings, []);
    const mesh = await buildFlywheel(params, module);
    const engine = { unitOptions: { mm: { factorFromInch: 25.4, decimals: 2 } } };
    const download = async files => {
      const { blob, fileName } = await prepareModelDownload({ engine, project: flywheel,
        params: { ...params, files }, mesh, unit: "mm" });
      return { bytes: new Uint8Array(await blob.arrayBuffer()), fileName };
    };
    const wheel = await download("Wheel STL");
    const vertices = readPart(wheel.bytes);
    const r = params.diameter * 12.7;
    assert.ok(vertices.every(([x,y]) => Math.hypot(x,y) <= r + 0.001));
    assert.ok(Math.abs(vertices.reduce((max,v) => Math.max(max,v[2]),0) - params.rimDepth*25.4 - 1.2) < 0.001);
    assert.equal(Boolean(mesh.derived.textHeight), Boolean(params.topText || params.bottomText));
    if (params.sweep === "Straight") {
      const halfWidth = params.spokeWidth * 12.7;
      const hub = Math.max(0.195*r, 1.18*halfWidth/Math.sin(Math.PI/params.spokeCount)), inner = r-params.rimWidth*25.4;
      const midway = (hub + inner)/2;
      // Sample edges crossing the midspan plane, even when the mesh optimizer
      // has merged coplanar faces along the straight section.
      const section = [];
      for (let i = 0; i < vertices.length; i+=3) {
        for (let j = 0; j < 3; j++) {
          const a = vertices[i+j], b = vertices[i+(j+1)%3];
          if (a[0] >= midway || b[0] < midway) continue;
          const t = (midway-a[0])/(b[0]-a[0]);
          const y = a[1]+t*(b[1]-a[1]);
          if (Math.abs(y) < halfWidth*1.1) section.push([midway, y, a[2]+t*(b[2]-a[2])]);
        }
      }
      assert.ok(section.some(([,y]) => Math.abs(y-halfWidth)<0.001), "full spoke width at midpoint");
      assert.ok(new Set(section.map(v => v[2])).size >= 8, "rounded front edges");
      for (const joint of [hub, inner]) {
        assert.ok(vertices.some(([x,y,z]) => x > 0 && y > halfWidth*1.1 && y < halfWidth*2.8 &&
          Math.abs(Math.hypot(x,y)-joint)<0.1 && z > params.rimDepth*25.4*0.68), "flared, raised joint");
      }
    }
    const both = await download("Both (ZIP)");
    if (!params.deskBase) {
      assert.deepEqual(both, wheel);
      return;
    }
    const stand = await download("Stand STL");
    const slot = readPart(stand.bytes).filter(v => Math.abs(v[2]-0.07*r)<0.001).map(v => v[1]);
    assert.ok(Math.abs(Math.max(...slot)-Math.min(...slot)-(params.rimDepth+params.clearance)*25.4)<0.001);
    assert.deepEqual(unzipSync(both.bytes), { [wheel.fileName]: wheel.bytes, [stand.fileName]: stand.bytes });
  });
}

test("impossible rim and spoke widths give guidance", () => {
  assert.match(flywheel.validate({ ...flywheel.defaults, rimWidth: 2 }).warnings[0], /rim width/);
  assert.match(flywheel.validate({ ...flywheel.defaults, spokeWidth: 1 }).warnings[0], /spoke width/);
});

test("personalized links preserve lettering, punctuation and blank lines", () => {
  const params = { ...flywheel.defaults, topText: "Sam’s Café", bottomText: "", deskBase: false };
  const state = partState("flywheel", flywheel, params, "mm", []);
  const saved = readDesign("flywheel", sharePath("flywheel", state).split("=")[1]);
  assert.deepEqual(restoreDesign("flywheel", flywheel, saved).params, params);
  saved.changes.topText = "X".repeat(25);
  assert.equal(restoreDesign("flywheel", flywheel, saved), null);
});
