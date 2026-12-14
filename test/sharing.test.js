import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { guidePage } from "../server/guide-pages.js";
import { counterPageKeys } from "../src/lib/counter-pages.js";
import { pages, routes, pageKeyFromSlug } from "../src/lib/guides.js";
import { sharePath, partState, readDesign, restoreDesign, validDrive } from "../src/lib/share.js";

test("each workshop tool has a crawlable page, image, instructions and FAQs", () => {
  assert.deepEqual(Object.keys(routes).sort(), [...counterPageKeys].sort());
  const template = readFileSync("index.html", "utf8");
  const images = new Set();
  for (const key of Object.keys(pages)) {
    const html = guidePage(template, key);
    const slug = routes[key] || "";
    if (slug) assert.equal(pageKeyFromSlug(slug), key);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])["@graph"];
    assert.equal(graph[0].url, "https://crankincramers.com/" + slug);
    assert.equal(graph[0].step.length, 3);
    assert.equal(graph[1]["@type"], "FAQPage");
    assert.ok(html.includes('<main class="initial-guide">'));
    assert.ok(html.includes('<meta property="og:image" content="' + graph[0].image + '">'));
    const path = new URL(graph[0].image).pathname;
    assert.ok(existsSync("public" + path));
    assert.ok(!images.has(path));
    images.add(path);
  }
  assert.equal(pageKeyFromSlug("hit-and-miss"), "hit-and-miss");
  assert.equal(pageKeyFromSlug("gaskets"), "headGasket");
});

const project = {
  defaults: { part: "assembly", size: 4, switchPosition: "none" },
  previewParts: { assembly: "Assembled", cutaway: "Cutaway" },
  controlGroups: [{ fields: [{ key: "size", min: 1, max: 10 },
    { key: "switchPosition", type: "select", options: ["none","top","side"] }] }],
};

test("a link carries dimensions, units, battery view and built-in artwork, never uploaded files", () => {
  const key = "miadyDryCellBattery";
  const params = { part: "cutaway", size: 3.625, switchPosition: "top" };
  const wrap = { design: "workshop-cell", paper: "letter", showLabel: true };
  const snapshot = partState(key, project, params, "mm", [], false, { ...wrap, scan: "private" });
  const path = sharePath(key, snapshot);
  const data = new URL(path, "https://example.org").searchParams.get("design");
  assert.equal(readDesign("sprocket", data), null);
  const state = readDesign(key, data);
  assert.ok(!JSON.stringify(state).includes("private"));
  assert.deepEqual(restoreDesign(key, project, state), { params, unit: "mm", wrap, deleted: [], dimensions: false });
  state.wrap.scan = "not a local file";
  state.wrap.spec = { width: 1 };
  assert.deepEqual(restoreDesign(key, project, state).wrap, wrap);
});

test("new dry-cell links keep cutaway and No label while old links open assembled", () => {
  const key = "miadyDryCellBattery";
  const config = { ...project, defaults: { ...project.defaults, part: "cutaway" } };
  const wrap = { design: "none", paper: "letter", showLabel: false };
  const state = partState(key, config, config.defaults, "in", [], false, wrap);
  const restored = restoreDesign(key, config, state);
  assert.equal(restored.params.part, "cutaway");
  assert.deepEqual(restored.wrap, wrap);
  assert.equal(restoreDesign(key, config, { unit: "in", changes: {} }).params.part, "assembly");
});

test("invalid links do not inject unknown fields or out-of-range geometry", () => {
  for (const changes of [{size: -1},{size:"8"},{size:1e100},{other:3},{part:"unknown"},{switchPosition:"other"},JSON.parse('{"__proto__":1}')]) {
    assert.equal(restoreDesign("miadyDryCellBattery", project, {unit:"mm",changes}), null);
  }
  for (const value of ["!", null, "a".repeat(12100), "e30"]) assert.equal(readDesign("tractor", value), null);
  assert.equal(validDrive({n1: 200}),false);
});

test("removed openings and dimension callouts survive a head gasket link", () => {
  const gasket = { defaults: { gasketBoltCount: 4, gasketSlotCount: 3 }, controlGroups: [], exportType: "dxf" };
  const deleted = [{ type:"slot", index:1 }, { type:"bolt", index:0 }];
  const state = partState("headGasket", gasket, gasket.defaults, "in", deleted, true);
  const design = restoreDesign("headGasket", gasket, state);
  assert.deepEqual(design.deleted, deleted);
  assert.equal(design.dimensions, true);
  assert.equal(restoreDesign("headGasket", gasket, {...state, deleted:[{type:"slot",index:3}]}),null);
});
