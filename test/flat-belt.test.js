import test from "node:test";
import assert from "node:assert/strict";
import { defaultBelt, solveBelt, tapeMeasure, validBelt } from "../src/lib/flat-belt.js";
import { beltPath, platformPlan } from "../src/lib/preview/drive-layout.js";
import { sharePath, readDesign } from "../src/lib/share.js";

const near = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-8, actual+" vs "+expected);

test("equal open pulleys give a circumference and two straight runs", () => {
  const result = solveBelt({ ...defaultBelt, driven:6, extra:1.25 });
  near(result.length, 72 + Math.PI*6);
  near(result.straight, 36);
  near(result.cut, result.length+1.25);
  near(result.wrapA, Math.PI);
  near(result.drivenRpm, 300);
  near(result.feetPerMinute, 150*Math.PI);
});

for (const crossed of [false,true]) {
  test((crossed ? "crossed" : "open")+" belt agrees with the drawing and reverses to the original spacing", () => {
    for (const [driver,driven,centers] of [[6,14,36],[14,6,36],[10,10,10.01],[1,50,100]]) {
      const settings = { ...defaultBelt, crossed, driver, driven, centers, extra:3 };
      const result = solveBelt(settings);
      const inverse = solveBelt({ ...settings, solve:"centers", length:result.length });
      near(inverse.centers, centers);
      near(inverse.cut, result.length+3);
      near(result.drivenRpm, 300*driver/driven);
      near(result.wrapA, crossed ? result.wrapB : 2*Math.PI-result.wrapB);
      const path = beltPath({ x:0, end:centers, r:driver/2, s:driven/2, twisted:crossed });
      const polyline = path.slice(1).reduce((sum,[x,y],i) => sum+Math.hypot(x-path[i][0], y-path[i][1]),0);
      assert.ok(Math.abs(polyline-result.length)<0.0015*result.length);
      if (centers >= (driver+driven)/2+0.5) {
        near(platformPlan([{type:"belt",driver,driven,centers,twisted:crossed}])[0].length,result.length);
      }
    }
  });
}

test("invalid dimensions and impossible belts are rejected", () => {
  for (const changes of [{ centers:10 }, { driver:0 }, { rpm:NaN }, { extra:-1 }, { solve:"centers",length:5 }]) {
    assert.ok(solveBelt({ ...defaultBelt, ...changes }).error);
  }
  assert.ok(!validBelt({ ...defaultBelt, crossed:"yes" }));
});

test("display fractions round to the nearest sixteenth and links retain units and dimensions", () => {
  assert.equal(tapeMeasure(3.498),"3 1/2 in");
  assert.equal(tapeMeasure(4.999),"5 in");
  assert.equal(tapeMeasure(0.0625),"1/16 in");
  const state = { ...defaultBelt, unit:"mm", crossed:true, solve:"centers" };
  const path = sharePath("flatBelt", state);
  assert.deepEqual(readDesign("flatBelt", path.split("=")[1]), state);
});
