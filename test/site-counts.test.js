import assert from "node:assert/strict";
import test from "node:test";

let instance = 0;
const freshClient = () => import(`../src/lib/site-counts.js?test=${++instance}`);
const response = (counts) => new Response(JSON.stringify(counts), { headers: { "Content-Type": "application/json" } });

test("each project gets one visit per document and responses cannot lower its totals", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", (url, options) => new Promise((resolve) => requests.push({ url, options, resolve })));
  const client = await freshClient();
  const updates = [];
  client.subscribeSiteCounts("flatBeltPulley", (counts) => updates.push(counts));
  const visit = client.recordVisit("flatBeltPulley");
  assert.equal(client.recordVisit("flatBeltPulley"), visit);
  const sprocketVisit = client.recordVisit("sprocket");
  assert.equal(client.recordVisit("sprocket"), sprocketVisit);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "/api/counts/flatBeltPulley/visit");
  assert.equal(requests[1].url, "/api/counts/sprocket/visit");
  assert.equal(requests[0].options.headers["X-Counter-Event"], "1");

  const download = client.recordDownload("flatBeltPulley");
  requests[2].resolve(response({ visits: 20, downloads: 12 }));
  await download;
  requests[0].resolve(response({ visits: 19, downloads: 11 }));
  await visit;
  requests[1].resolve(response({ visits: 1, downloads: 0 }));
  await sprocketVisit;
  assert.deepEqual(updates.at(-1), { visits: 20, downloads: 12 });

  let sprocketCounts;
  client.subscribeSiteCounts("sprocket", (counts) => { sprocketCounts = counts; });
  assert.deepEqual(sprocketCounts, { visits: 1, downloads: 0 });
  assert.equal(client.recordVisit("flatBeltPulley"), visit);
  assert.equal(requests.length, 3);
});

test("switching projects never displays a late response from the previous project", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", (url) => new Promise((resolve) => requests.push({ url, resolve })));
  const client = await freshClient();
  const displayed = [];
  const unsubscribe = client.subscribeSiteCounts("flatBeltPulley", (counts) => displayed.push(counts));
  const pulleyVisit = client.recordVisit("flatBeltPulley");
  unsubscribe();
  client.subscribeSiteCounts("miadyDryCellBattery", (counts) => displayed.push(counts));
  const batteryVisit = client.recordVisit("miadyDryCellBattery");
  requests[1].resolve(response({ visits: 4, downloads: 2 }));
  await batteryVisit;
  requests[0].resolve(response({ visits: 100, downloads: 90 }));
  await pulleyVisit;
  assert.deepEqual(displayed, [null, null, { visits: 4, downloads: 2 }]);

  let pulleyCounts;
  client.subscribeSiteCounts("flatBeltPulley", (counts) => { pulleyCounts = counts; });
  assert.deepEqual(pulleyCounts, { visits: 100, downloads: 90 });
});

test("unavailable or invalid responses never fail downloads or display fake totals", async (t) => {
  const client = await freshClient();
  const updates = [];
  client.subscribeSiteCounts("sprocket", (counts) => updates.push(counts));
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  await assert.doesNotReject(client.recordDownload("sprocket"));
  fetch.mock.mockImplementation(async () => new Response("Unavailable", { status: 503 }));
  await assert.doesNotReject(client.recordDownload("sprocket"));
  fetch.mock.mockImplementation(async () => response({ visits: -1, downloads: "12" }));
  await assert.doesNotReject(client.recordDownload("sprocket"));
  fetch.mock.mockImplementation(async () => response(null));
  await assert.doesNotReject(client.recordDownload("sprocket"));
  assert.deepEqual(updates, [null]);
});

test("missing or unknown project keys never send unassigned events", async (t) => {
  const client = await freshClient();
  const fetch = t.mock.method(globalThis, "fetch", async () => response({ visits: 1, downloads: 1 }));
  for (const key of [undefined, "not-a-project", "../sprocket", "__proto__"]) {
    let counts = "unchanged";
    const unsubscribe = client.subscribeSiteCounts(key, (value) => { counts = value; });
    await client.recordVisit(key);
    await client.recordDownload(key);
    unsubscribe();
    assert.equal(counts, null);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("downloads keep their original project, and mobile preparation does not count", async (t) => {
  const { createDownload, startDesktopDownload } = await import("../src/lib/download.js");
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(url);
    return response({ visits: 1, downloads: requests.length });
  });
  t.mock.method(URL, "createObjectURL", () => "blob:prepared-file");
  let mobile = true;
  let clicks = 0;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { matchMedia: () => ({ matches: mobile }) } });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      body: { appendChild() {} },
      createElement: () => ({ click() { clicks += 1; }, remove() {} }),
    },
  });
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  });

  const file = createDownload(new Blob(["part"]), "part.stl", "sprocket");
  assert.equal(file.pageKey, "sprocket");
  assert.throws(() => { file.pageKey = "flatBeltPulley"; }, TypeError);
  startDesktopDownload(file);
  assert.equal(clicks, 0);
  assert.equal(requests.length, 0);
  mobile = false;
  startDesktopDownload(file);
  const label = createDownload(new Blob(["label"]), "wrap.pdf", "miadyDryCellBattery");
  startDesktopDownload(label);
  assert.equal(clicks, 2);
  assert.deepEqual(requests, ["/api/counts/sprocket/download", "/api/counts/miadyDryCellBattery/download"]);
});
