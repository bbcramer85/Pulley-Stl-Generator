import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "three/addons/libs/fflate.module.js";
import { bundleBatteryModel } from "../src/lib/battery-kit.js";

test("the dry-cell ZIP keeps the selected STL and sizes the selected label independently of preview visibility", async t => {
  const art = await readFile(new URL("../src/lib/vintage-label-art.pdf", import.meta.url));
  t.mock.method(globalThis, "fetch", async () => new Response(art));
  const spec = { width: 590, height: 148, voltage: 12, seamOverlap: 6 };
  const stl = new Blob(["solid model\nendsolid model"]);
  for (const [design, name, paper, pages] of [
    ["field-ignitor", "Field Ignitor", "letter", 3],
    ["workshop-cell", "Workshop Cell", "single", 1],
  ]) {
    const zip = await bundleBatteryModel(stl,"print-layout.stl",{spec,design,paper,showLabel:false});
    assert.equal(zip.type,"application/zip");
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    assert.deepEqual(files["print-layout.stl"],new Uint8Array(await stl.arrayBuffer()));
    const pdf = await PDFDocument.load(files[design+"-wrap.pdf"]);
    assert.equal(pdf.getTitle(),name+" - Vintage Dry Cell wrap label");
    assert.equal(pdf.getPageCount(),pages);
  }
});
