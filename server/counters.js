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
  return { ...totals, pages };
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

  return {
    get: (pageKey) => enqueue(async () => pageTotals(await load(), pageKey)),
    increment: (pageKey, name) => enqueue(async () => {
      if (!isCounterPage(pageKey)) throw new Error("Unknown counter page.");
      if (!counterNames.has(name)) throw new Error("Unknown counter.");
      const current = await load();
      const currentPage = pageTotals(current, pageKey);
      const next = {
        ...validateCounts({ ...current, [name]: current[name] + 1 }),
        pages: {
          ...current.pages,
          [pageKey]: validateCounts({ ...currentPage, [name]: currentPage[name] + 1 }),
        },
      };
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

export function createCounterHandler(store, { onError = console.error } = {}) {
  return async function handleCounters(request, response) {
    const pathname = request.url.split("?")[0];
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
      const counts = counter ? await store.increment(pageKey, counter) : await store.get(pageKey);
      respond(response, 200, counts);
    } catch (error) {
      onError("Counter request failed:", error);
      respond(response, 503, { error: "Counts are temporarily unavailable." });
    }
    return true;
  };
}
