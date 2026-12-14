import { timingSafeEqual } from "node:crypto";
import { counterPageKeys, isCounterPage } from "../src/lib/counter-pages.js";

const battery = /^(6v-4\.5ah|12v-(5|7|9|12)ah|custom)-(none|top|side)$/;
const products = new Set([
  "Belt fasteners", "2 inch wide flat belt", "Laser cutting tool", "Gasket material",
  "V-belt link belt", "Roller chain", "Conveyor chain", "Bearings", "Shaft stock",
  "Flat belt stock", "Link belt", "Chain", "Master links", "V-belts", "Bushings",
  "Battery", "Binding posts", "Switch", "M3 hardware", "PLA filament", "Adhesive",
]);
export function validActivity(page, event, detail) {
  if (!isCounterPage(page)) return false;
  if (event === "affiliate") return products.has(detail);
  if (event === "battery") return page === "miadyDryCellBattery" && battery.test(detail);
  return ["start", "complete", "exit"].includes(event) && detail === "all";
}

function authorized(request, localPreview) {
  if (localPreview && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(request.socket.remoteAddress)
      && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(request.headers.host)) return true;
  const password = process.env.WORKSHOP_OWNER_PASSWORD;
  if (!password) return false;
  const expected = Buffer.from("Basic " + Buffer.from("owner:" + password).toString("base64"));
  const supplied = Buffer.from(request.headers.authorization || "");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

const name = key => ({
  speed: "Ice cream mixer", tractor: "Tractor drive", "hit-and-miss": "Hit &amp; Miss",
  miadyDryCellBattery: "Vintage Dry Cell", vBeltPulley: "V-Belt Pulley",
}[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()));

export async function dashboard(request, response, store, localPreview) {
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Robots-Tag", "noindex");
  if (!authorized(request, localPreview)) {
    response.writeHead(401, { "WWW-Authenticate": 'Basic realm="Workshop owner"' });
    response.end("Owner sign-in required.");
    return;
  }
  const { pages, activity = {} } = await store.snapshot();
  const entries = Object.entries(activity);
  const sum = (event, key) => entries.reduce((total, [id, count]) => {
    const [page, type] = id.split("/");
    return type === event && (!key || key === page) ? total + count : total;
  }, 0);
  const rate = (a, b) => b ? (100 * a / b).toFixed(1) + "%" : "—";
  const rows = counterPageKeys.map(key => {
    const { visits = 0, downloads = 0 } = pages[key] || {};
    const mobile = sum("mobile", key);
    const desktop = sum("desktop", key);
    return `<tr><th>${name(key)}</th><td>${visits}</td><td>${downloads}</td>
      <td>${rate(sum("converted", key), mobile + desktop)}</td>
      <td>${mobile}</td><td>${desktop}</td><td>${sum("affiliate", key)}</td>
      <td>${sum("facebook-visits", key)}</td><td>${sum("facebook-downloads", key)}</td></tr>`;
  });
  const breakdown = type => {
    const items = entries.sort((a,b) => b[1] - a[1]).flatMap(([id, count]) => {
      const [page, event, detail] = id.split("/");
      if (event !== type || !validActivity(page, event, detail)) return [];
      const label = event === "exit" ? name(page) : event === "battery"
        ? detail.replace(/-(none|top|side)$/, (_, pos) => " · " + (pos === "none" ? "no" : pos) + " switch")
        : name(page) + " · " + detail;
      return [`<li>${label} <strong>${count}</strong></li>`];
    });
    return items.join("") || "<li>No events yet</li>";
  };
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" });
  response.end(`<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>Workshop activity</title>
    <style>
    *{box-sizing:border-box}body{background:#f3f3ed;color:#19332f;font:15px/1.45 system-ui;margin:0}
    header{background:#19332f;color:white;padding:18px 5%;border-bottom:3px solid #c99d62}
    main{max-width:1160px;margin:auto;padding:16px}h1{font: bold 26px Georgia;margin:0}
    h2{font-size:18px;margin:0 0 10px}section{background:white;padding:16px;border-radius:9px;overflow:auto;border:1px solid #d2d9d3}
    table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}
    td,th{padding:8px;white-space:nowrap;border-bottom:1px solid #e3eae6}
    th:first-child{text-align:left}thead{background:#edf5f1}p{color:#4d625b;font-size:14px}
    .groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px;margin:12px 0}
    ul{padding:0;margin:0}li{display:flex;justify-content:space-between;gap:10px;padding:6px 0}
    </style><header><h1>Crankin’ Cramer’s · Workshop activity</h1></header><main>
    <section><h2>Projects</h2><table><thead><tr><th>Project</th><th>Visits</th><th>Downloads</th>
    <th>Conversion</th><th>Mobile</th><th>Desktop</th><th>Product clicks</th><th>Facebook visits</th><th>Facebook downloads</th></tr></thead>
    <tbody>${rows.join("")}</tbody></table>
    <p>Conversion is the share of measured project visits with at least one download action. Multiple files count once for conversion. Facebook counts are a subset of the totals, starting when source tracking was added. They include recognized referrals and in-app visits. Switching browsers can lose that information. Downloads count requests.</p></section>
    <div class="groups"><section><h2>Workshop tour</h2>
    ${sum("start")} started · ${sum("complete")} finished · ${sum("exit")} exited early
    <p>Completion rate · ${rate(sum("complete"), sum("start"))}</p><h2>Early exits by stop</h2><ul>${breakdown("exit")}</ul></section>
    <section><h2>Battery configurations</h2><p>First download per project visit</p><ul>${breakdown("battery")}</ul></section>
    <section><h2>Affiliate clicks</h2><ul>${breakdown("affiliate")}</ul></section></div></main></html>`);
}
