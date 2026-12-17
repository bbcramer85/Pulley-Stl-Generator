import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { catalog, manualPages } from "../server/manual-pages.js";
import { guidePages } from "../server/guide-pages.js";
import { origin } from "../src/lib/guides.js";

test("all manuals have linked, server-readable pages, matching PDF lengths and source references", async () => {
  const pages = await manualPages();
  const library = pages.get("/manuals");
  for (const m of await catalog()) {
    assert.ok(library.includes('href="'+m.path+'"'));
    const html = pages.get(m.path);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(data["@graph"][0].url,origin+m.path);
    assert.ok(html.includes('rel="canonical" href="'+origin+m.path+'"'));
    for (const section of m.sections) {
      assert.ok(html.includes('id="'+section.id+'"'));
      assert.ok(html.includes('#page='+section.page+'"'));
    }
    for (const file of m.files) {
      const path = m.base+file.name;
      assert.ok(html.includes('href="'+path+'"'));
      const pdf = await PDFDocument.load(await readFile("public"+path));
      assert.equal(pdf.getPageCount(),file.pages,path);
    }
  }
});

test("build includes the library and each manual in workshop navigation and sitemap",async t=>{
  const dir = await mkdtemp(join(tmpdir(),"manual-pages-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await writeFile(join(dir,"index.html"),'<title>Workshop</title><div id="app"></div>');
  await guidePages().writeBundle({dir});
  const sitemap = await readFile(join(dir,"sitemap.xml"),"utf8");
  assert.ok((await readFile(join(dir,"index.html"),"utf8")).includes('href="/manuals"'));
  assert.ok((await readFile(join(dir,"robots.txt"),"utf8")).includes(origin+"/sitemap.xml"));
  for (const path of (await manualPages()).keys()) {
    assert.ok(sitemap.includes("<loc>"+origin+path+"</loc>"));
  }
});
