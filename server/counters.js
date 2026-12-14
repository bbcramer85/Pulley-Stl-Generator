import { dashboard, validActivity } from "./dashboard.js";
import { mkdir, open, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { isCounterPage } from "../src/lib/counter-pages.js";

const counterNames = new Set(["visits", "downloads"]);

export function counterFilePath(env = process.env) {
  return path.resolve(env.COUNTER_FILE || path.join(env.RAILWAY_VOLUME_MOUNT_PATH || "data", "counts.json"));
}

function validateCounts(value) {
  if (!value || ![value.visits, value.downloads].every((count) => Number.isSafeInteger(count) && count >= 0)) {
    throw new Error("Counter file does not contain valid totals.");
  }
  return { visits: value.visits, downloads: value.downloads };
}

function validateStore(value) {
  const totals = validateCounts(value);
  if (value.pages !== undefined && (!value.pages || typeof value.pages !== "object" || Array.isArray(value.pages))) {
    throw new Error("Counter file does not contain valid page totals.");
  }
  const pages = Object.fromEntries(Object.entries(value.pages || {}).map(([pageKey, pageCounts]) => {
    if (!isCounterPage(pageKey)) throw new Error("Counter file contains an unknown page.");
    return [pageKey, validateCounts(pageCounts)];
  }));
  // Older files contain only site totals. Keep that history in the aggregate;
  // there is no evidence for assigning it to individual generators.
  if (value.activity !== undefined && (!value.activity || typeof value.activity !== "object" ||
      Array.isArray(value.activity) || !Object.values(value.activity).every(n => Number.isSafeInteger(n) && n >= 0))) {
    throw new Error("Invalid activity counters.");
  }
  return { ...totals, pages, activity: value.activity };
}

function pageTotals(counts, pageKey) {
  if (pageKey === undefined) return validateCounts(counts);
  if (!isCounterPage(pageKey)) throw new Error("Unknown counter page.");
  return { ...(counts.pages[pageKey] || { visits: 0, downloads: 0 }) };
}

// A single server process owns the file. The queue keeps concurrent events from
// overwriting each other, and rename prevents a partial write replacing totals.
export function createCounterStore(filePath) {
  let counts;
  let queue = Promise.resolve();

  function enqueue(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }

  async function load() {
    if (!counts) {
      try {
        counts = validateStore(JSON.parse(await readFile(filePath, "utf8")));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        counts = { visits: 0, downloads: 0, pages: {} };
      }
    }
    return counts;
  }

  async function persist(next) {
    const temporaryPath = `${filePath}.${process.pid}.tmp`;
    await mkdir(path.dirname(filePath), { recursive: true });
    try {
      const file = await open(temporaryPath, "w", 0o600);
      try {
        await file.writeFile(`${JSON.stringify(next)}\n`, "utf8");
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(temporaryPath, filePath);
      counts = next;
    } finally {
      await rm(temporaryPath, { force: true }).catch(() => {});
    }
  }

  function withActivity(current, pageKey, event, detail = "all") {
    const key = [pageKey, event, detail].join("/");
    const count = (current.activity?.[key] ?? 0) + 1;
    if (!Number.isSafeInteger(count)) throw new Error("Invalid event total.");
    return { ...current, activity: { ...current.activity, [key]: count } };
  }

  return {
    get: (pageKey) => enqueue(async () => pageTotals(await load(), pageKey)),
    snapshot: () => enqueue(async () => structuredClone(await load())),
    track: (pageKey, event, detail) => enqueue(async () => {
      if (!validActivity(pageKey, event, detail)) throw new Error("Invalid event.");
      await persist(withActivity(await load(), pageKey, event, detail));
    }),
    increment: (pageKey, name, metadata = {}) => enqueue(async () => {
      if (!isCounterPage(pageKey)) throw new Error("Unknown counter page.");
      if (!counterNames.has(name)) throw new Error("Unknown counter.");
      const current = await load();
      const currentPage = pageTotals(current, pageKey);
      let next = {
        ...current,
        ...validateCounts({ ...current, [name]: current[name] + 1 }),
        pages: {
          ...current.pages,
          [pageKey]: validateCounts({ ...currentPage, [name]: currentPage[name] + 1 }),
        },
      };
      if (name === "visits" && ["mobile", "desktop"].includes(metadata.device)) {
        next = withActivity(next, pageKey, metadata.device);
      }
      if (metadata.source === "facebook") next = withActivity(next, pageKey, "facebook-" + name);
      if (name === "downloads" && metadata.first) {
        next = withActivity(next, pageKey, "converted");
        if (validActivity(pageKey, "battery", metadata.battery)) {
          next = withActivity(next, pageKey, "battery", metadata.battery);
        }
      }
      await persist(next);
      return pageTotals(counts, pageKey);
    }),
  };
}

function respond(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(JSON.stringify(body));
}

function sameOriginEvent(request) {
  if (request.headers["x-counter-event"] !== "1") return false;
  const fetchSite = request.headers["sec-fetch-site"];
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
  if (request.headers.origin) {
    try {
      const origin = new URL(request.headers.origin);
      const protocol = request.headers["x-forwarded-proto"]?.split(",")[0].trim() || (request.socket.encrypted ? "https" : "http");
      if (origin.origin !== `${protocol}://${request.headers.host}`) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function hasEmptyBody(request) {
  return new Promise((resolve, reject) => {
    let empty = true;
    request.on("data", (chunk) => { if (chunk.length) empty = false; });
    request.on("end", () => resolve(empty));
    request.on("error", reject);
    request.on("aborted", () => reject(new Error("Event request aborted.")));
  });
}

export function createCounterHandler(store, { onError = console.error, localPreview = false } = {}) {
  return async function handleCounters(request, response) {
    const pathname = request.url.split("?")[0];
    if (pathname === "/owner" || pathname.startsWith("/api/activity/")) {
      try {
        if (pathname === "/owner") {
          await dashboard(request, response, store, localPreview);
        } else {
          const [, , , page, event, rawDetail, extra] = pathname.split("/");
          let detail;
          try { detail = decodeURIComponent(rawDetail); } catch { detail = ""; }
          if (request.method !== "POST" || !sameOriginEvent(request)) {
            respond(response, 403, { error: "Event request rejected." });
          } else if (extra !== undefined || !validActivity(page, event, detail) || !await hasEmptyBody(request)) {
            respond(response, 400, { error: "Invalid activity." });
          } else {
            await store.track(page, event, detail);
            response.writeHead(204).end();
          }
        }
      } catch (error) {
        onError("Activity request failed:", error);
        respond(response, 503, { error: "Activity unavailable." });
      }
      return true;
    }
    if (pathname !== "/api/counts" && !pathname.startsWith("/api/counts/")) return false;
    const match = /^\/api\/counts\/([^/]+)(?:\/(visit|download))?$/.exec(pathname);
    const pageKey = match?.[1];
    const counter = match?.[2] === "visit" ? "visits" : match?.[2] === "download" ? "downloads" : undefined;
    if (pathname !== "/api/counts" && (!match || !isCounterPage(pageKey))) {
      respond(response, 404, { error: "Not found." });
      return true;
    }
    const method = counter ? "POST" : "GET";
    if (request.method !== method) {
      respond(response, 405, { error: "Method not allowed." }, { Allow: method });
      return true;
    }
    if (counter && !sameOriginEvent(request)) {
      respond(response, 403, { error: "Event request rejected." });
      return true;
    }
    try {
      if (counter && !await hasEmptyBody(request)) {
        respond(response, 400, { error: "Event requests must have an empty body." });
        return true;
      }
      const counts = counter ? await store.increment(pageKey, counter, {
        device: request.headers["x-workshop-device"],
        source: request.headers["x-workshop-source"],
        first: request.headers["x-first-download"] === "1",
        battery: request.headers["x-battery-choice"],
      }) : await store.get(pageKey);
      respond(response, 200, counts);
    } catch (error) {
      onError("Counter request failed:", error);
      respond(response, 503, { error: "Counts are temporarily unavailable." });
    }
    return true;
  };
}
