import { routes, pageMetadata } from "./guides.js";
import { maxSpacing, maxOffset } from "./preview/drive-layout.js";
import { labelDesigns } from "./wrap-label-layout.js";

// A link always starts from factory defaults, never the recipient's saved design.
// Only dimensions, lettering, preset IDs and toggles are included. Never include a file or scan.
export function sharePath(key, state) {
  const path = "/" + routes[key];
  if (!state) return path;
  const encoded = btoa(JSON.stringify([1, key, state]).replace(/[^\x00-\x7f]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return path + "?design=" + encoded;
}

export function readDesign(key, encoded) {
  if (!encoded || encoded.length > 12000 || !/^[\w-]+$/.test(encoded)) return null;
  try {
    const [version, page, state] = JSON.parse(atob(encoded.replaceAll("-", "+").replaceAll("_", "/")));
    return version === 1 && key === page && state && typeof state === "object" && !Array.isArray(state) ? state : null;
  } catch { return null; }
}

export function partState(key, project, params, unit, deleted, dimensions, wrap) {
  const changes = Object.fromEntries(Object.entries(params).filter(([k, v]) => v !== project.defaults[k]));
  const state = { unit, changes };
  if (key === "headGasket" && deleted.length) state.deleted = deleted;
  if (project.exportType === "dxf" && dimensions) state.dimensions = true;
  if (key === "miadyDryCellBattery" && wrap) {
    // Older links omitted the assembled view. Keep new links explicit across default changes.
    changes.part = params.part;
    const { design, paper, showLabel } = wrap;
    state.wrap = { design, paper, showLabel };
  }
  return state;
}

export function restoreDesign(key, project, state) {
  if (!state || !["in","mm"].includes(state.unit) || !state.changes ||
      typeof state.changes !== "object" || Array.isArray(state.changes)) return null;
  const params = structuredClone(project.defaults);
  if (key === "miadyDryCellBattery" && !Object.hasOwn(state.changes, "part")) params.part = "assembly";
  const fields = project.controlGroups.flatMap(group => group.fields);
  for (const [name, value] of Object.entries(state.changes)) {
    if (!Object.hasOwn(params, name)) return null;
    const field = fields.find(item => item.key === name);
    if (name === "part") {
      if (typeof value !== "string" || !Object.hasOwn(project.previewParts ?? {}, value)) return null;
    } else if (name === "spokeStyle") {
      if (!["curved", "straight"].includes(value)) return null;
    } else if (!field) return null;
    else if (field.type === "text") {
      if (typeof value !== "string" || value.length > field.maxLength || /[\r\n]/.test(value)) return null;
    } else if (field.type === "select") {
      if (typeof value !== "string" || !field.options.includes(value)) return null;
    } else if (field.type === "toggle") {
      if (typeof value !== "boolean") return null;
    } else if (!Number.isFinite(value) || value < field.min - 1e-8 || value > field.max + 1e-8) return null;
    params[name] = value;
  }
  const deleted = state.deleted ?? [];
  if (!Array.isArray(deleted) || deleted.length > 42 || deleted.some(item =>
    key !== "headGasket" || !item || !["slot", "bolt"].includes(item.type) ||
    !Number.isInteger(item.index) || item.index < 0 ||
    item.index >= Number(item.type === "slot" ? params.gasketSlotCount : params.gasketBoltCount))) return null;
  const wrap = state.wrap;
  if (wrap && (key !== "miadyDryCellBattery" || typeof wrap.design !== "string" ||
      !Object.hasOwn(labelDesigns, wrap.design) || !["letter", "single"].includes(wrap.paper) ||
      typeof wrap.showLabel !== "boolean")) return null;
  return { params, unit: state.unit, deleted: deleted.map(({type,index}) => ({type,index})),
    dimensions: state.dimensions === true,
    wrap: wrap && { design: wrap.design, paper: wrap.paper, showLabel: wrap.showLabel } };
}

export function validDrive(s) {
  const size = n => Number.isFinite(n) && n >= 0 && n <= 1e9;
  if (s?.axleGears !== undefined && typeof s.axleGears !== "boolean") return false;
  if (!s || ![s.n1,s.targetMin,s.targetMax,s.driveDia,s.desiredRpm].every(size) ||
    !["in","mm"].includes(s.driveUnit) || !["driven","driver"].includes(s.solveFor) ||
    !["flatBeltPulley","vBeltPulley"].includes(s.pulleyType) ||
    ![s.showBeltTrain,s.showGearTrain,s.showIceCreamDisplay,s.showAnimation].every(v => typeof v === "boolean") ||
    !Number.isSafeInteger(s.nextStageId) || s.nextStageId < 1 || s.nextStageId > 1e6 ||
    ![s.belts,s.straights,s.stageOrder].every(Array.isArray) || s.stageOrder.length > 64 ||
    s.stageOrder.length !== s.belts.length + s.straights.length) return false;
  const ids = new Set();
  for (const [type, stages] of [["belt", s.belts], ["gear", s.straights]]) {
    for (const stage of stages) {
      if (!stage || typeof stage.id !== "string" || !/^(belt|gear)-[0-9]+$/.test(stage.id) ||
          !stage.id.startsWith(type) || Number(stage.id.split("-")[1]) >= s.nextStageId ||
          !size(stage.driver) || !size(stage.driven) || (type === "belt" && typeof stage.twisted !== "boolean")) return false;
      if (stage.centers !== undefined && (!size(stage.centers) || stage.centers > maxSpacing)) return false;
      if (stage.offset !== undefined && (!size(stage.offset) || stage.offset > maxOffset)) return false;
      ids.add(stage.id);
    }
  }
  return typeof s.chosenBelt === "string" && (!s.chosenBelt || /^belt-\d+$/.test(s.chosenBelt)) &&
    s.stageOrder.every(row => row && ids.delete(row.id) && row.type === row.id.split("-")[0]);
}

let displayedKey;
export function updateAddress(key, path) {
  if (location.pathname + location.search + location.hash !== path) history.replaceState(null, "", path);
  if (displayedKey === key) return;
  displayedKey = key;
  const { title, description, url, og, data } = pageMetadata(key);
  document.title = title + " | Crankin' Cramer's";
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  for (const [name, value] of Object.entries(og)) {
    document.querySelector(`meta[property="og:${name}"]`)?.setAttribute("content", value);
  }
  const graph = document.querySelector('script[type="application/ld+json"]');
  if (graph) graph.textContent = JSON.stringify(data);
}

export async function copyAddress(path) {
  const url = new URL(path, location.origin).href;
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    window.prompt("Copy this design link", url);
    return false;
  }
}
