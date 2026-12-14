import { isCounterPage } from "./counter-pages.js";

const pages = new Map();
// Record a source category only. No referrer URL, click identifier or user agent is stored.
const fromFacebook = typeof document !== "undefined" &&
  (/^https?:\/\/(?:[\w-]+\.)*(?:facebook\.com|fb\.com|fb\.me)(?:\/|$)/i.test(document.referrer)
    || /\b(?:FBAN|FBAV|FB_IAB)\b/i.test(navigator.userAgent));
let batteryChoice;
export function setBatteryChoice(params) {
  batteryChoice = params.batteryPreset + "-" + params.switchPosition;
}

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
    const headers = { "X-Counter-Event": "1" };
    if (fromFacebook) headers["X-Workshop-Source"] = "facebook";
    if (event === "visit" && typeof window !== "undefined") {
      headers["X-Workshop-Device"] = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches ? "mobile" : "desktop";
    }
    if (event === "download" && !page.converted) {
      page.converted = true;
      headers["X-First-Download"] = "1";
      if (pageKey === "miadyDryCellBattery" && batteryChoice) headers["X-Battery-Choice"] = batteryChoice;
    }
    const response = await fetch(`/api/counts/${encodeURIComponent(pageKey)}/${event}`, {
      method: "POST",
      headers,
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
