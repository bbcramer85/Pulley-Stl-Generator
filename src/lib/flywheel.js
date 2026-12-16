import { formatMillimeters } from "./state/control-utils.js";

const line = (key, label, placeholder) => ({
  key, label, type: "text", unit: "", maxLength: 24, placeholder, hint: "Optional",
});
const choice = (key, label, options) => ({ key, label, type: "select", unit: "", options });

export const flywheel = {
  label: "Flywheel",
  defaults: {
    topText: "CRANKIN' CRAMER'S", bottomText: "ENGINE WORKSHOP",
    lettering: "Classic serif", deskBase: true, diameter: 5, spokeCount: 6, sweep: "Curved",
    spokeWidth: 0.25, rimWidth: 0.875, rimDepth: 0.4, clearance: 0.016, files: "Both (ZIP)",
  },
  controlGroups: [
    { title: "Personalize your flywheel", fields: [
      line("topText", "Top lettering", "Name or initials"),
      line("bottomText", "Bottom lettering", "Date or dedication"),
      choice("lettering", "Typeface", ["Classic serif", "Bold sans"]),
      { key: "deskBase", type: "toggle", label: "Desk base", hint: "Separate STL" },
      { ...choice("files", "Download", ["Both (ZIP)", "Wheel STL", "Stand STL"]),
        showWhen: { key: "deskBase", value: true } },
    ] },
    { title: "Wheel dimensions", open: true, fields: [
      { key: "diameter", label: "Wheel diameter", min: 3, max: 12, step: 0.1 },
      { key: "rimWidth", label: "Rim width", hint: "Outer edge to spokes", min: 0.25, max: 3.5, step: 0.01 },
      { key: "rimDepth", label: "Rim depth", hint: "Back to front, before text", min: 0.125, max: 1.5, step: 0.01 },
      { key: "spokeWidth", label: "Spoke width", min: 0.08, max: 1.5, step: 0.01 },
      { key: "spokeCount", label: "Spoke count", unit: "", min: 3, max: 12, step: 1 },
      choice("sweep", "Spoke style", ["Curved", "Straight"]),
      { key: "clearance", label: "Slot clearance", hint: "Total extra width", min: 0.004, max: 0.05,
        step: 0.001, showWhen: { key: "deskBase", value: true } },
    ] },
  ],
  validate(params) {
    const warnings = [];
    if ([params.topText, params.bottomText].some(text => text.length > 24 || /[\r\n]/.test(text))) {
      warnings.push("Use up to 24 characters per line.");
    }
    const r = params.diameter / 2;
    const limit = Math.min(0.25*r, 1.4*(r-params.rimWidth)*Math.sin(Math.PI/params.spokeCount));
    const size = inches => params.unit === "mm" ? Math.floor(inches*254)/10 + " mm" : Math.floor(inches*1000)/1000 + " in";
    if (params.rimWidth > 0.6*r + 1e-8) {
      warnings.push("Reduce rim width to " + size(0.6*r) + " or less to leave room for spokes.");
    } else if (params.spokeWidth > limit + 1e-8) {
      warnings.push("Reduce spoke width to " + size(limit) + " or less, or increase the wheel diameter.");
    }
    return { params, warnings };
  },
  async generate(params) {
    const { buildFlywheel } = await import("./flywheel-geometry.js");
    return buildFlywheel(params);
  },
  metrics(d, unit) {
    const rows = [["Wheel diameter", formatMillimeters(unit, d.diameter)],
      ["Rim width × depth", formatMillimeters(unit, d.rimWidth, d.depth)],
      ["Spoke width", formatMillimeters(unit, d.spokeWidth)]];
    if (d.baseWidth) rows.push(["Desk base", formatMillimeters(unit, d.baseWidth, d.baseDepth)]);
    if (d.textHeight) rows.push(["Smallest lettering", formatMillimeters(unit, d.textHeight)]);
    return rows;
  },
  filePrefix: "flywheel", stlName: "display_flywheel", fileDimensionKey: "diameter", binaryStl: true,
};
