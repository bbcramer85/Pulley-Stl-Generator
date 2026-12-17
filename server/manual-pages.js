import { readFile, readdir, stat, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { origin } from "../src/lib/guides.js";

const esc = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const brand = "Crankin' Cramer's";
const title = "Historical Engine Manuals";
const description = "Search restored manuals, factory instructions and illustrated parts lists for vintage stationary and hit-and-miss engines.";
const home = "/manuals";

export async function catalog(root = "public/library") {
  const entries = await readdir(root, { withFileTypes: true });
  return Promise.all(entries.filter(e => e.isDirectory()).sort((a,b) => a.name.localeCompare(b.name)).map(async ({name: slug}) => {
    const dir = join(root, slug);
    const m = JSON.parse(await readFile(join(dir, "manual.json"), "utf8"));
    const fail = msg => { throw new Error(dir + ": " + msg); };
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug === "index") fail("Use a lowercase, hyphenated directory name");
    for (const field of ["title","maker","category","description","cover","alt","intro"]) {
      if (!m[field]?.trim()) fail("Missing " + field);
    }
    for (const field of ["models","files","sections","sources"]) {
      if (!Array.isArray(m[field]) || !m[field].length) fail("Missing " + field);
    }
    for (const {url,label} of m.sources) if (!label || !/^https?:$/.test(new URL(url).protocol)) fail("Invalid source");
    const asset = async name => {
      if (!/^[a-zA-Z0-9_.-]+\.(pdf|png|jpe?g|webp|html)$/i.test(name)) fail("Invalid filename " + name);
      const info = await stat(join(dir, name));
      if (!info.isFile() || !info.size) fail("Empty asset " + name);
      return (info.size / 1e6).toFixed(1) + " MB";
    };
    for (const f of m.files) {
      if (!/\.pdf$/i.test(f.name) || !f.label || !Number.isInteger(f.pages) || f.pages < 1) fail("Invalid PDF entry");
      f.size = await asset(f.name);
    }
    await asset(m.cover);
    if (m.viewer) await asset(m.viewer);
    if (m.figure) await asset(m.figure.name);
    const anchors = new Set();
    for (const s of m.sections) {
      if (!s.title || !s.text) fail("Missing section text");
      s.id ??= "page-" + s.page;
      if (!/^[a-z0-9-]+$/.test(s.id) || anchors.has(s.id)) fail("Invalid or duplicate section id " + s.id);
      anchors.add(s.id);
    }
    for (const {page} of [...m.sections, ...(m.figure ? [m.figure] : [])]) {
      if (!Number.isInteger(page) || page < 1 || page > m.files[0].pages) fail("Page outside main PDF");
    }
    return {...m, slug, path: home + "/" + slug, base: "/library/" + slug + "/"};
  }));
}

function shell(path, name, summary, image, alt, schema, body) {
  const url = origin + path;
  const graph = {"@context":"https://schema.org","@graph":[schema, {
    "@type":"BreadcrumbList", itemListElement: [["Engine workshop","/"],[title,home],...(path===home?[]:[[name,path]])].map(([label,href],i)=>({
      "@type":"ListItem", position:i+1, name:label, item:origin+href
    }))
  }]};
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} | ${brand}</title>
<meta name="description" content="${esc(summary)}"><link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(name)}"><meta property="og:description" content="${esc(summary)}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}">
<meta property="og:site_name" content="${brand}"><meta property="og:image" content="${origin + image}">
<meta property="og:image:alt" content="${esc(alt)}"><meta name="robots" content="max-image-preview:large">
<script type="application/ld+json">${JSON.stringify(graph).replaceAll("<","\\u003c")}</script>
<link rel="stylesheet" href="/manuals.css"><script defer src="/manuals.js"></script></head>
<body><header><nav aria-label="Main"><a class="brand" href="/">Crankin’ Cramer’s</a>
<a href="/">Workshop</a><a href="/manuals" ${path===home?'aria-current="page"':""}>Manuals</a></nav></header>
<main>${body}</main><footer><a href="/">Engine workshop</a><a href="/manuals">All manuals</a></footer></body></html>`;
}

function library(list) {
  const schema = {"@type":"CollectionPage", name:title, description, url:origin+home,
    mainEntity:{"@type":"ItemList",numberOfItems:list.length,itemListElement:list.map((m,i)=>({
      "@type":"ListItem",position:i+1,name:m.title,url:origin+m.path
    }))}};
  const categories = [...new Set(list.map(m=>m.category))].sort();
  const body = `<div class="mast"><p class="overline">Crankin’ Cramer’s &nbsp; / &nbsp; Reference library</p>
<h1>${title}</h1><p class="lead">Find factory instructions, parts lists and restored drawings for stationary and hit-and-miss engines.</p></div>
<div class="search" hidden><label for="query">Find a manual</label><div class="controls">
<input type="search" id="query" placeholder="Maker, model or topic" autocomplete="off">
${categories.length>1?`<select aria-label="Category" id="category"><option value="">All categories</option>${categories.map(c=>`<option>${esc(c)}</option>`).join("")}</select>`:""}
<button type="button" id="reset">Clear</button></div></div>
<div class="rule"><h2>Manuals</h2><span id="count" role="status">${list.length} available</span></div>
<section id="shelf" aria-label="Available manuals">${list.map(m=>`
<article data-category="${esc(m.category)}" data-topics="${esc(m.sections.map(s=>s.title+" "+s.text).join(" "))}">
<a class="art" href="${m.path}" tabindex="-1"><img src="${m.base+m.cover}" alt="${esc(m.alt)}" loading="lazy"></a>
<div class="summary"><p class="overline">${esc(m.category)} &nbsp; / &nbsp; ${esc(m.maker)}</p>
<h2><a href="${m.path}">${esc(m.title)}</a></h2>
<p>${esc(m.description)}</p><p class="models">Models &nbsp; ${m.models.map(esc).join(" · ")}</p>
<div class="actions"><a class="primary" href="${m.path}">View manual &nbsp; →</a>
<a href="${m.base+m.files[0].name}" download>PDF · ${m.files[0].pages} pages</a></div></div></article>`).join("")}</section>
<p hidden id="empty">No manuals matched. Try a shorter model number or clear the search.</p>`;
  return shell(home,title,description,list[0].base+list[0].cover,list[0].alt,schema,body);
}

function detail(m) {
  const file = m.files[0], pdf = m.base+file.name, image = m.base+m.cover;
  const schema = {"@type":"TechArticle",name:m.title,headline:m.title,url:origin+m.path,
    description:m.description,image:origin+image,inLanguage:"en",publisher:{"@type":"Organization",name:brand,url:origin},
    about:m.models.map(model=>m.maker+" "+model),citation:m.sources.map(s=>s.url),
    articleBody:m.intro+" "+m.sections.map(s=>s.title+" "+s.text).join(" "),
    encoding:m.files.map(f=>({"@type":"MediaObject",name:f.label,contentUrl:origin+m.base+f.name,encodingFormat:"application/pdf",contentSize:f.size}))};
  const body = `<a class="back" href="/manuals">← All engine manuals</a>
<section class="feature"><div><p class="overline">${esc(m.category)} &nbsp; / &nbsp; ${esc(m.maker)}</p>
<h1>${esc(m.title)}</h1><p class="lead">${esc(m.description)}</p>
<p class="models">Models &nbsp; ${m.models.map(esc).join(" · ")}</p>
<div class="actions"><a class="primary" href="${pdf}">Read PDF &nbsp; ↗</a><a download href="${pdf}">Download · ${file.size}</a></div>
<p class="small">${file.pages} pages &nbsp; · &nbsp; Remastered by Crankin’ Cramer’s</p></div>
<a class="art" href="${m.viewer ? m.base+m.viewer : m.base+m.cover}"><img src="${image}" alt="${esc(m.alt)}">
<span>${esc(m.viewerLabel || "Enlarge illustration")} &nbsp; ↗</span></a></section>
<div class="columns"><section><h2>Inside the manual</h2><p>${esc(m.intro)}</p>
${m.sections.map(s=>`<section class="topic" id="${s.id}"><h3><a href="#${s.id}">${esc(s.title)}</a>
<a class="jump" href="${pdf}#page=${s.page}">PDF p. ${s.page} ↗</a></h3><p>${esc(s.text)}</p></section>`).join("")}</section>
<aside><h2>Downloads</h2>${m.files.map(f=>`<a class="file" download href="${m.base+f.name}">${esc(f.label)} ↓<small>PDF &nbsp;·&nbsp; ${f.pages} pages &nbsp;·&nbsp; ${f.size}</small></a>`).join("")}
${m.figure?`<figure><a href="${pdf}#page=${m.figure.page}"><img src="${m.base+m.figure.name}" alt="${esc(m.figure.alt)}"><figcaption>${esc(m.figure.caption)} ↗</figcaption></a></figure>`:""}
<h2>Original sources</h2>${m.sources.map(s=>`<p><a href="${esc(s.url)}">${esc(s.label)} ↗</a></p>`).join("")}
<h2>Reference this manual</h2><p id="cite">${esc(m.title)}. Remastered by Crankin’ Cramer’s. <a href="${origin+m.path}">${origin+m.path}</a></p>
<button hidden id="copy">Copy citation</button><span role="status" id="copied"></span></aside></div>`;
  return shell(m.path,m.title,m.description,image,m.alt,schema,body);
}

export async function manualPages() {
  const list = await catalog();
  if (!list.length) throw new Error("Add at least one manual to public/library");
  return new Map([[home,library(list)],...list.map(m=>[m.path,detail(m)])]);
}

export async function writeManuals(dir) {
  const pages = await manualPages();
  await mkdir(join(dir,"manuals"),{recursive:true});
  for (const [path,html] of pages) {
    await writeFile(join(dir,path===home?"manuals/index.html":path.slice(1)+".html"),html);
  }
  return Array.from(pages.keys(),path=>origin+path);
}

export function localManuals(server) {
  server.middlewares.use(async (req,res,next)=>{
    const path=req.url.split("?")[0].replace(/\/$/,"");
    if(path!==home && !path.startsWith(home+"/")) return next();
    try {
      const html=(await manualPages()).get(path);
      res.setHeader("Content-Type","text/html; charset=utf-8");
      if (!html) res.statusCode=404;
      res.end(html || '<a href="/manuals">Manual not found. Browse the library.</a>');
    } catch (err) {next(err);}
  });
}
