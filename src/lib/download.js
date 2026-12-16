import { createOnePieceStlMesh } from "./manifold-union.js";
import { recordDownload } from "./site-counts.js";

export function isBlockingWarning(message) {
  return !message.startsWith("Recommended change:");
}

export function createDownload(blob, fileName, pageKey) {
  return Object.freeze({ url: URL.createObjectURL(blob), fileName, pageKey });
}

export function releaseDownload(download) {
  if (download) {
    // Allow time for any browser download already using this link to finish.
    window.setTimeout(() => URL.revokeObjectURL(download.url), 60_000);
  }
}

export function needsSaveTap() {
  return window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
}

export function startDesktopDownload({ url, fileName, pageKey }) {
  // Give mobile browsers a direct tap on the prepared file, after generation finishes.
  if (needsSaveTap() || navigator.userActivation?.isActive === false) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  void recordDownload(pageKey);
}

export async function prepareModelDownload({ engine, project, params, mesh, unit }) {
  const unitOption = engine.unitOptions[unit] || engine.unitOptions.in;
  const displayFactor = unitOption.factorFromInch || 1;
  const fileDimensionValue = params[project.fileDimensionKey];
  const fileDimension =
    typeof fileDimensionValue === "number"
      ? Number((fileDimensionValue * displayFactor).toFixed(unitOption.decimals))
      : fileDimensionValue ?? project.label;
  const cleanDimension = String(fileDimension).replace(/[^0-9.]+/g, "-");

  if (project.exportType === "dxf") {
    const fileName = `${project.filePrefix}-${cleanDimension}${unit}.dxf`;
    const exportMesh = unit === "mm" ? scaleDxfMesh(mesh, displayFactor) : mesh;
    const blob = new Blob([engine.dxfToString(exportMesh, project.stlName, unit)], {
      type: "application/dxf;charset=utf-8",
    });
    return { blob, fileName };
  }

  if (mesh.standTriangles) {
    const stem = project.filePrefix + "-" + cleanDimension + unit;
    const part = (name, triangles) => [stem + "-" + name + ".stl",
      new Uint8Array(meshToBinaryStl(triangles, name === "wheel" ? project.stlName : "flywheel_stand", 25.4))];
    if (params.files === "Both (ZIP)") {
      const { zipSync } = await import("three/addons/libs/fflate.module.js");
      const files = Object.fromEntries([part("wheel", mesh.exportTriangles), part("stand", mesh.standTriangles)]);
      return { fileName: stem + ".zip", blob: new Blob([zipSync(files, { level: 3 })], { type: "application/zip" }) };
    }
    if (params.files === "Stand STL") {
      const [fileName, bytes] = part("stand", mesh.standTriangles);
      return { fileName, blob: new Blob([bytes], { type: "model/stl" }) };
    }
  }
  const suffix = mesh.fileSuffix ? `-${mesh.fileSuffix}` : "";
  const dimension = project.fileDimensionKey.endsWith("ToothCount")
    ? String(fileDimensionValue) + "-teeth"
    : cleanDimension + unit;
  const preset = params.batteryPreset ? "-" + params.batteryPreset : "";
  const fileName = `${project.filePrefix}${preset}-${dimension}${suffix}.stl`;
  const stlScale = 25.4;
  const exportResult = project.onePieceStl ? await createOnePieceStlMesh(mesh, { scale: stlScale }) : null;
  const exportMesh = exportResult?.mesh || (mesh.exportTriangles ? { triangles: mesh.exportTriangles } : mesh);
  const exportScale = exportResult ? 1 : stlScale;
  const contents = project.binaryStl
    ? meshToBinaryStl(exportMesh.triangles, project.stlName, exportScale)
    : engine.meshToAsciiStl(exportMesh, project.stlName, exportScale);
  const blob = new Blob([contents], { type: "model/stl" });
  return { blob, fileName, exportResult };
}

function meshToBinaryStl(triangles, name, scale) {
  const headerSize = 80;
  const firstFacet = headerSize + 4;
  const facetSize = 50;
  const buffer = new ArrayBuffer(firstFacet + triangles.length * facetSize);
  const data = new DataView(buffer);
  new TextEncoder().encodeInto(name, new Uint8Array(buffer, 0, headerSize));
  data.setUint32(headerSize, triangles.length, true);
  for (const [index, { a, b, c, normal }] of triangles.entries()) {
    let offset = firstFacet + index * facetSize;
    for (const [vector, factor] of [[normal, 1], [a, scale], [b, scale], [c, scale]]) {
      for (const value of vector) {
        data.setFloat32(offset, value * factor, true);
        offset += 4;
      }
    }
  }
  return buffer;
}

function scaleDxfMesh(mesh, factor) {
  const scaleEntity = (entity) => {
    if (entity.type === "circle" || entity.type === "arc") {
      return {
        ...entity,
        x: entity.x * factor,
        y: entity.y * factor,
        radius: entity.radius * factor,
      };
    }
    if (entity.type === "line") {
      return {
        ...entity,
        x1: entity.x1 * factor,
        y1: entity.y1 * factor,
        x2: entity.x2 * factor,
        y2: entity.y2 * factor,
      };
    }
    return entity;
  };

  return {
    ...mesh,
    entities: mesh.entities.map(scaleEntity),
    bounds: mesh.bounds
      ? {
          minX: mesh.bounds.minX * factor,
          minY: mesh.bounds.minY * factor,
          maxX: mesh.bounds.maxX * factor,
          maxY: mesh.bounds.maxY * factor,
        }
      : mesh.bounds,
  };
}
