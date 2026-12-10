import { isCounterPage } from "./counter-pages.js";

const pages = new Map();

function pageState(pageKey) {
  if (!isCounterPage(pageKey)) return null;
  if (!pages.has(pageKey)) pages.set(pageKey, { counts: null, visitRequest: null, listeners: new Set() });
  return pages.get(pageKey);
}

export function subscribeSiteCounts(pageKey, listener) {
  const page = pageState(pageKey);
  listener(page?.counts ?? null);
  if (!page) return () => {};
  page.listeners.add(listener);
  return () => page.listeners.delete(listener);
}

export function recordVisit(pageKey) {
  const page = pageState(pageKey);
  if (!page) return Promise.resolve();
  // Each project counts once per document, even when visitors switch back to it.
  page.visitRequest ??= updateCounts(pageKey, "visit");
  return page.visitRequest;
}

export function recordDownload(pageKey) {
  return updateCounts(pageKey, "download");
}

async function updateCounts(pageKey, event) {
  const page = pageState(pageKey);
  if (!page) return;
  try {
    const response = await fetch(`/api/counts/${encodeURIComponent(pageKey)}/${event}`, {
      method: "POST",
      headers: { "X-Counter-Event": "1" },
      credentials: "same-origin",
      cache: "no-store",
      keepalive: true,
    });
    if (!response.ok) return;
    const next = await response.json();
    if (!next || ![next.visits, next.downloads].every((value) => Number.isSafeInteger(value) && value >= 0)) return;

    // Late responses update only their original project and cannot lower totals.
    page.counts = Object.freeze({
      visits: Math.max(page.counts?.visits ?? 0, next.visits),
      downloads: Math.max(page.counts?.downloads ?? 0, next.downloads),
    });
    page.listeners.forEach((listener) => listener(page.counts));
  } catch {
    // Counting is optional: a network failure must never block a file download.
  }
}
