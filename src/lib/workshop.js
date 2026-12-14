import { writable } from "svelte/store";

export const fineSteps = writable(false);
export const projectLinks = {
  flatBeltPulley: "flat-belt-pulley",
  vBeltPulley: "v-belt-pulley",
  sprocket: "sprocket",
  straightCutGear: "straight-cut-gear",
  bevelGear: "bevel-gear",
  shaftSpacer: "shaft-spacer",
  lineshaftHanger: "lineshaft-hanger",
  speedReductionBracket: "speed-reduction-bracket",
  miadyDryCellBattery: "vintage-dry-cell",
  headGasket: "head-gasket",
  roundIgnitorGasket: "round-ignitor-gasket",
  squareIgnitorGasket: "square-ignitor-gasket",
  dripOilerGasket: "drip-oiler-gasket",
};

export function readSettings(key) {
  try {
    return JSON.parse(localStorage.getItem("workshop-v1-" + key)) ?? {};
  } catch {
    return {};
  }
}

export function saveSettings(key, settings) {
  try {
    localStorage.setItem("workshop-v1-" + key, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function restorePart(key, project) {
  const saved = readSettings(key);
  const params = structuredClone(project.defaults);
  const fields = project.controlGroups.flatMap(group => group.fields);
  for (const [name, value] of Object.entries(saved.params ?? {})) {
    if (!Object.hasOwn(params, name) || typeof value !== typeof params[name]) continue;
    const field = fields.find(item => item.key === name);
    if (typeof value === "number" && (!Number.isFinite(value) || value < field?.min || value > field?.max)) continue;
    if (typeof value === "string") {
      const style = name === "spokeStyle" && ["straight", "curved"].includes(value);
      const part = name === "part" && Object.hasOwn(project.previewParts ?? {}, value);
      if (!style && !part && !field?.options?.includes(value)) continue;
    }
    params[name] = value;
  }
  return params;
}

export function track(page, event, detail = "all") {
  const path = [page, event, detail].map(encodeURIComponent).join("/");
  void fetch("/api/activity/" + path, {
    method: "POST", headers: { "X-Counter-Event": "1" }, keepalive: true,
  }).catch(() => {});
}
