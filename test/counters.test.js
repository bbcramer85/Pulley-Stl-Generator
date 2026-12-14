import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { counterFilePath, createCounterHandler, createCounterStore } from "../server/counters.js";

async function temporaryStore(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "mechanical-counts-"));
  t.after(async () => {
    const resolved = path.resolve(directory);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    assert.ok(path.basename(resolved).startsWith("mechanical-counts-"));
    await rm(resolved, { recursive: true, force: true });
  });
  return path.join(directory, "counts.json");
}

test("selects the explicit file, Railway volume, or local data directory", () => {
  assert.equal(counterFilePath({ COUNTER_FILE: "custom/totals.json", RAILWAY_VOLUME_MOUNT_PATH: "volume" }), path.resolve("custom/totals.json"));
  assert.equal(counterFilePath({ RAILWAY_VOLUME_MOUNT_PATH: "volume" }), path.resolve("volume/counts.json"));
  assert.equal(counterFilePath({}), path.resolve("data/counts.json"));
});

test("concurrent events stay separate by project and survive a restart", async (t) => {
  const filePath = await temporaryStore(t);
  const store = createCounterStore(filePath);
  assert.deepEqual(await store.get("flatBeltPulley"), { visits: 0, downloads: 0 });
  await Promise.all(Array.from({ length: 60 }, (_, index) => store.increment(
    index % 2 === 0 ? "flatBeltPulley" : "sprocket",
    index % 3 === 0 ? "downloads" : "visits",
  )));
  assert.deepEqual(await store.get(), { visits: 40, downloads: 20 });
  assert.deepEqual(await store.get("flatBeltPulley"), { visits: 20, downloads: 10 });
  assert.deepEqual(await store.get("sprocket"), { visits: 20, downloads: 10 });
  assert.deepEqual(await store.get("miadyDryCellBattery"), { visits: 0, downloads: 0 });
  const freshStore = createCounterStore(filePath);
  assert.deepEqual(await freshStore.get("sprocket"), { visits: 20, downloads: 10 });
  const returned = await freshStore.increment("miadyDryCellBattery", "visits");
  returned.downloads = 999;
  assert.deepEqual(await freshStore.get("miadyDryCellBattery"), { visits: 1, downloads: 0 });
  assert.deepEqual(await freshStore.get(), { visits: 41, downloads: 20 });
  assert.deepEqual(JSON.parse(await readFile(filePath, "utf8")), {
    visits: 41, downloads: 20,
    pages: {
      flatBeltPulley: { visits: 20, downloads: 10 },
      sprocket: { visits: 20, downloads: 10 },
      miadyDryCellBattery: { visits: 1, downloads: 0 },
    },
  });
});

test("old totals remain aggregate history without inventing project counts", async (t) => {
  const filePath = await temporaryStore(t);
  const original = '{"visits":120,"downloads":36}';
  await writeFile(filePath, original);
  const store = createCounterStore(filePath);
  assert.deepEqual(await store.get(), { visits: 120, downloads: 36 });
  assert.deepEqual(await store.get("sprocket"), { visits: 0, downloads: 0 });
  assert.equal(await readFile(filePath, "utf8"), original);
  assert.deepEqual(await store.increment("sprocket", "downloads"), { visits: 0, downloads: 1 });
  assert.deepEqual(await store.get(), { visits: 120, downloads: 37 });
  const reloaded = createCounterStore(filePath);
  assert.deepEqual(await reloaded.get("flatBeltPulley"), { visits: 0, downloads: 0 });
  assert.deepEqual(await reloaded.get("sprocket"), { visits: 0, downloads: 1 });
  assert.deepEqual(await reloaded.get(), { visits: 120, downloads: 37 });
});

test("rejects corrupt totals without resetting or overwriting them", async (t) => {
  const filePath = await temporaryStore(t);
  const malformed = [
    { visits: -1, downloads: 8 },
    { visits: 2, downloads: 8, pages: [] },
    { visits: 2, downloads: 8, pages: { sprocket: { visits: 2, downloads: -1 } } },
    { visits: 2, downloads: 8, pages: { unknown: { visits: 2, downloads: 1 } } },
  ];
  for (const value of malformed) {
    const original = JSON.stringify(value);
    await writeFile(filePath, original);
    const store = createCounterStore(filePath);
    await assert.rejects(store.get());
    await assert.rejects(store.increment("sprocket", "downloads"));
    assert.equal(await readFile(filePath, "utf8"), original);
  }
  const store = createCounterStore(filePath);
  await assert.rejects(store.get());
  await writeFile(filePath, '{"visits":2,"downloads":8}');
  assert.deepEqual(await store.increment("sprocket", "downloads"), { visits: 0, downloads: 1 });
});

test("rejects invalid keys and unsafe totals while keeping the queue usable", async (t) => {
  const filePath = await temporaryStore(t);
  await writeFile(filePath, JSON.stringify({ visits: Number.MAX_SAFE_INTEGER, downloads: 4 }));
  const store = createCounterStore(filePath);
  for (const pageKey of ["unknown", "__proto__", "constructor", "sprocket/visit", "", undefined]) {
    await assert.rejects(store.increment(pageKey, "visits"), /Unknown counter page/);
  }
  await assert.rejects(store.get("unknown"), /Unknown counter page/);
  await assert.rejects(store.increment("sprocket", "unknown"), /Unknown counter\./);
  await assert.rejects(store.increment("sprocket", "visits"), /valid totals/);
  assert.deepEqual(await store.increment("sprocket", "downloads"), { visits: 0, downloads: 1 });
  assert.deepEqual(await store.get(), { visits: Number.MAX_SAFE_INTEGER, downloads: 5 });
});

async function startServer(t, store) {
  const handle = createCounterHandler(store, { onError: () => {} });
  const server = http.createServer(async (request, response) => {
    if (await handle(request, response)) return;
    response.end("generator");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (suffix, options = {}) => fetch(`${base}/api/counts/${suffix}`, {
    method: "POST",
    headers: { "X-Counter-Event": "1", Origin: base, ...options.headers },
    ...(options.body === undefined ? {} : { body: options.body }),
  });
  return { base, post };
}

test("HTTP endpoints read and increment only the specified project", async (t) => {
  const filePath = await temporaryStore(t);
  const store = createCounterStore(filePath);
  const { base, post } = await startServer(t, store);
  assert.equal(await (await fetch(base)).text(), "generator");
  assert.deepEqual(await (await fetch(`${base}/api/counts/flatBeltPulley`)).json(), { visits: 0, downloads: 0 });
  const first = await post("flatBeltPulley/visit");
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "no-store");
  assert.deepEqual(await first.json(), { visits: 1, downloads: 0 });
  assert.deepEqual(await (await post("sprocket/download")).json(), { visits: 0, downloads: 1 });
  assert.deepEqual(await (await post("speed/visit")).json(), { visits: 1, downloads: 0 });
  assert.deepEqual(await (await fetch(`${base}/api/counts/flatBeltPulley`)).json(), { visits: 1, downloads: 0 });
  assert.deepEqual(await (await fetch(`${base}/api/counts/miadyDryCellBattery`)).json(), { visits: 0, downloads: 0 });
  assert.deepEqual(await (await fetch(`${base}/api/counts`)).json(), { visits: 2, downloads: 1 });
});

test("rejects invalid routes and requires explicit same-origin empty POST events", async (t) => {
  const store = createCounterStore(await temporaryStore(t));
  const { base, post } = await startServer(t, store);
  assert.equal((await fetch(`${base}/api/counts/sprocket/visit`)).status, 405);
  for (const route of ["visit", "download", "unknown/visit", "sprocket/unknown", "sprocket/visit/extra", "__proto__/visit"]) {
    assert.equal((await post(route)).status, 404, route);
  }
  assert.equal((await post("sprocket/visit", { headers: { Origin: "https://other.example" } })).status, 403);
  assert.equal((await post("sprocket/visit", { headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
  assert.equal((await post("sprocket/visit", { headers: { "X-Counter-Event": "" } })).status, 403);
  assert.equal((await post("sprocket/visit", { body: "{broken-json" })).status, 400);
  assert.equal((await fetch(`${base}/api/counts`, { method: "POST" })).status, 405);
  assert.equal((await post("sprocket")).status, 405);
  assert.deepEqual(await store.get(), { visits: 0, downloads: 0 });
});

test("storage failure returns unavailable without blocking the generator", async (t) => {
  const filePath = await temporaryStore(t);
  await writeFile(filePath, "not-json");
  const { base, post } = await startServer(t, createCounterStore(filePath));
  assert.equal((await fetch(`${base}/api/counts`)).status, 503);
  assert.equal((await fetch(`${base}/api/counts/sprocket`)).status, 503);
  assert.equal((await post("sprocket/visit")).status, 503);
  assert.equal(await (await fetch(base)).text(), "generator");
});

test("Facebook source adds a subset without double-counting visits or downloads", async t => {
  const store = createCounterStore(await temporaryStore(t));
  await store.increment("sprocket", "visits", {source:"facebook", device:"mobile"});
  await store.increment("sprocket", "downloads", {source:"facebook", first:true});
  await store.increment("sprocket", "visits", {source:"other"});
  const {activity, pages} = await store.snapshot();
  assert.equal(activity["sprocket/facebook-visits/all"], 1);
  assert.equal(activity["sprocket/facebook-downloads/all"], 1);
  assert.deepEqual(pages.sprocket, {visits:2,downloads:1});
});
