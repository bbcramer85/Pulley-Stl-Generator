import test from "node:test";
import assert from "node:assert/strict";
import { beltPath, driveLayout, inch, moveReduction, platformPlan } from "../src/lib/preview/drive-layout.js";
import { readDesign, sharePath, validDrive } from "../src/lib/share.js";
import { buildDrive } from "../src/lib/preview/drive-model.js";
import { driveSummary } from "../src/lib/drive-export.js";

const stages = [
  { id: "belt-1", type: "belt", driver: 5, driven: 12, twisted: false },
  { id: "belt-2", type: "belt", driver: 6, driven: 16, twisted: true },
  { id: "gear-3", type: "gear", driver: 3, driven: 6 },
];

test("the model sizes both pulleys and keeps successive stages on the same shaft", () => {
  const { runs: [first, second, gear] } = driveLayout(stages, false);
  assert.equal(first.r / first.s, 5 / 12);
  assert.equal(first.end, second.x);
  assert.notEqual(first.z, second.z);
  assert.equal(second.end, gear.x);
  assert.ok(Math.abs(gear.end - gear.x - gear.s - gear.r) < 1e-8);
  const changed = driveLayout([{ ...stages[0], driver: 7.125 }], true, 24);
  assert.ok(changed.runs[0].r > first.r);
  assert.equal(changed.runs[0].s, first.s);
});

test("open and crossed belts form closed paths tangent to both rims", () => {
  for (const run of driveLayout(stages.slice(0, 2), true, 24).runs) {
    const path = beltPath(run);
    assert.deepEqual(path[0], path.at(-1));
    const spans = path.slice(1).map((p,i) => [path[i], p]).filter(([a,b]) => Math.abs(b[0]-a[0]) > 1);
    assert.equal(spans.length, 2);
    for (const [[ax,ay],[bx,by]] of spans) {
      assert.equal(ay * by < 0, run.twisted);
      for (const [x,y] of [[ax,ay],[bx,by]]) {
        const center = x < (run.x + run.end) / 2 ? run.x : run.end;
        assert.ok(Math.abs((x-center)*(bx-ax) + y*(by-ay)) < 1e-8);
      }
    }
  }
});

test("both models provide stable edit targets and tolerate incomplete input", () => {
  for (const tractor of [true, false]) {
    for (const list of [stages, [], [{ ...stages[0], driver: 0, driven: 1e9 }]]) {
      const model = buildDrive({ stages: list, tractor, wheelDiaIn: 24 });
      assert.deepEqual(model.picks.map(p => p.userData.key),
        list.flatMap(s => [s.id + "-driver", s.id + "-driven"]));
      model.advance(.03, new Map(), 300);
      assert.ok(model.bounds.min.toArray().concat(model.bounds.max.toArray()).every(Number.isFinite));
      model.dispose();
    }
  }
});

test("the final 1:1 gear pair meets at the rear axle and reverses both tractor wheels", () => {
  const train = [...stages.slice(0,2).map(s => ({ ...s, twisted:false })),
    { id:"axle", type:"gear", driver:6, driven:6 }];
  const model = buildDrive({stages:train,tractor:true,wheelDiaIn:24});
  const [first,second,axle] = model.runs;
  assert.equal(first.end,second.x);
  assert.equal(second.end,axle.x);
  assert.ok(axle.z > second.z);
  assert.equal(axle.r,axle.s);
  assert.ok(Math.abs(axle.end-axle.x-axle.r-axle.s)<1e-8);
  const part = name => model.root.getObjectByName(name);
  assert.equal(part("rear-wheel").position.x,axle.end);
  const start = part("axle-driven").rotation.z;
  model.advance(.04, new Map([["axle-driver",46.875],["axle-driven",-46.875]]),300);
  const change = part("axle-driven").rotation.z-start;
  assert.ok(change>0 && part("front-wheel").rotation.z>0);
  assert.ok(Math.abs(part("axle-driver").rotation.z+change)<1e-8);
  assert.ok(Math.abs(part("rear-wheel").rotation.z-change)<1e-8);
  model.dispose();
});

test("repositioning a reduction adjusts both belts and extends the shared shaft", () => {
  const original = platformPlan(stages);
  const changes = moveReduction(original, 0, -8, 18.875);
  const edited = stages.map(s => ({ ...s, ...changes[s.id] }));
  const plan = platformPlan(edited);
  assert.equal(plan[0].centers, 17);
  assert.equal(plan[1].centers, 33);
  assert.equal(plan[1].x, original[1].x);
  assert.equal(plan[1].span, 12.875);
  assert.equal(plan[2].centers, 4.5);
  const { runs } = driveLayout(edited, false);
  assert.equal(runs[0].end, runs[1].x);
  assert.ok(Math.abs(runs[0].z - runs[1].z - plan[1].span * inch) < 1e-8);
  assert.ok(plan[0].length < original[0].length && plan[1].length > original[1].length);
});

test("tractor layout accounts for the height drop and moves the axle with the final shaft", () => {
  const train = [...stages.slice(0,2), { id:"axle", type:"gear", driver:6, driven:6 }];
  const original = platformPlan(train,true,24);
  const changes = moveReduction(original,0,-4,17);
  const edited = train.map(stage => ({...stage,...changes[stage.id]}));
  const plan = platformPlan(edited,true,24);
  const {runs} = driveLayout(edited,true,24);
  assert.ok(plan[0].drop > 0 && plan[1].drop === 0);
  assert.ok(plan[0].length < original[0].length && plan[1].length > original[1].length);
  assert.ok(Math.abs(plan[2].x - original[2].x) <= 1/16);
  assert.equal(plan[0].offset,17);
  assert.equal(plan[2].span,5);
  for (const [i,run] of runs.entries()) {
    assert.ok(Math.abs(Math.hypot(run.end-run.x,run.y-run.endY)/inch-plan[i].centers) < 1e-8);
    assert.ok(Math.abs(run.end/inch-plan[i].x) < 1e-8);
    assert.equal(run.z,plan[i].offset*inch);
  }
  const shifted = moveReduction(plan,1,8,4);
  const moved = platformPlan(edited.map(s => ({...s,...shifted[s.id]})),true,24);
  assert.ok(Math.abs(moved[2].x - plan[2].x - 8) < 1e-8);
  assert.equal(moved[2].centers,6);
  assert.equal(moved[2].offset,moved[1].offset+5);
});

test("video summaries include all stage sizes and compound unrounded reductions", () => {
  const belts = stages.slice(0,2).map((stage,i) => ({...stage,labelIndex:i+1}));
  const axle = {id:"axle",type:"gear",driver:6,driven:6};
  const tractor = driveSummary([...belts,axle]);
  assert.deepEqual(tractor.rows.map(r=>[r.driver,r.driven,r.ratio,r.cumulative]),[
    [5,12,"2.4:1","2.4:1"], [6,16,"2.667:1","6.4:1"], [6,6,"1:1","6.4:1"],
  ]);
  assert.equal(tractor.rows[2].name,"Axle gears (pitch)");
  assert.equal(tractor.total,"6.4:1");
  assert.equal(tractor.duration,6000);
  const fast = {...stages[2],labelIndex:1,driver:12,driven:6};
  assert.equal(driveSummary([fast]).total,"1:2");
  assert.equal(driveSummary([fast]).label,"Total step-up");
  assert.equal(driveSummary([...belts,fast]).total,"3.2:1");
  const long = driveSummary([...belts,...belts,...belts,...belts,fast]);
  assert.equal(long.pages,3);
  assert.equal(long.duration,9000);
  assert.equal(long.total,"838.861:1");
});

test("equal pulleys use two straight runs plus one circumference and crossed belts wrap farther", () => {
  const equal = { ...stages[0], driven:5, centers:20 };
  const [open, crossed] = platformPlan([equal, {...equal, twisted:true, offset:1}]);
  assert.equal(open.length, 40+5*Math.PI);
  assert.ok(crossed.length > open.length);
  assert.ok(crossed.span >= 5);
  assert.equal(moveReduction([open],0,-100,0)[open.id].centers,5.5);
});

test("old drives still load and new links validate their layout positions", () => {
  const setup = {
    n1:300, targetMin:40, targetMax:60, driveDia:24, driveUnit:"in", desiredRpm:50,
    solveFor:"driven", pulleyType:"flatBeltPulley", chosenBelt:"", showAnimation:true,
    showBeltTrain:true, showGearTrain:true, showIceCreamDisplay:true, nextStageId:4,
    belts:stages.slice(0,2), straights:stages.slice(2), stageOrder:stages.map(({type,id}) => ({type,id})),
  };
  assert.ok(validDrive(setup));
  setup.belts[0] = {...setup.belts[0],centers:16.125,offset:23.5};
  const path = sharePath("speed",setup);
  const restored = readDesign("speed",new URL(path,"https://example.org").searchParams.get("design"));
  assert.ok(validDrive(restored));
  assert.deepEqual(restored,setup);
  for (const change of [{centers:-3},{offset:Infinity},{offset:"8"},{centers:241}]) {
    assert.equal(validDrive({...setup,belts:[{...setup.belts[0],...change},setup.belts[1]]}),false);
  }
});
