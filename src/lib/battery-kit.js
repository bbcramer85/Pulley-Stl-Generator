import { zipSync, strToU8 } from "three/addons/libs/fflate.module.js";
import { makeWrapLabelPdf } from "./wrap-label-pdf.js";
import { prepareModelDownload, isBlockingWarning } from "./download.js";
import { normalizeParams } from "./state/control-utils.js";

export async function bundleBatteryModel(stl, fileName, request) {
  const files = {
    [fileName]: new Uint8Array(await stl.arrayBuffer()),
    [request.design + "-wrap.pdf"]: await makeWrapLabelPdf(request),
  };
  return new Blob([zipSync(files, { level: 3 })], { type: "application/zip" });
}

export async function makeBatteryKit(request) {
  const { project, projectKey, params, unit } = request;
  const files = {};
  const guide = await fetch(project.buildGuideUrl);
  if (!guide.ok) throw new Error("The assembly guide could not be loaded.");
  const instructions = await guide.text();
  if (!instructions.startsWith("# Vintage dry-cell")) throw new Error("The assembly guide is unavailable.");
  files["Assembly instructions.md"] = strToU8(instructions);
  if (request.design !== "none") files["Wrap label.pdf"] = await makeWrapLabelPdf(request);
  for (const part of ["body", "lid"]) {
    const raw = normalizeParams(projectKey, { ...params, part }, unit, []);
    const validated = project.validate(raw);
    const issue = validated.warnings.find(isBlockingWarning);
    if (issue) throw new Error(issue);
    const mesh = await project.generate(validated.params);
    const { blob } = await prepareModelDownload({ ...request, mesh });
    files[part + ".stl"] = new Uint8Array(await blob.arrayBuffer());
  }
  return new Blob([zipSync(files, { level: 3 })], { type: "application/zip" });
}
