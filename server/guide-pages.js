import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { origin, pageMetadata, pages, routes } from "../src/lib/guides.js";
import { writeManuals } from "./manual-pages.js";

const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function guidePage(template, key) {
  const { title, description, url, og, steps, faq, data } = pageMetadata(key);
  const head = `<title>${escape(title)} | Crankin' Cramer's</title>
    <link rel="canonical" href="${url}">
    <meta name="description" content="${escape(description)}">
    ${Object.entries(og).map(([name,value]) => `<meta property="og:${name}" content="${escape(value)}">`).join("\n    ")}
    <script type="application/ld+json">${JSON.stringify(data).replaceAll("<","\\u003c")}</script>`;
  const html = `<main class="initial-guide">
    <h1>${escape(title)}</h1><p>${escape(description)}</p>
    <noscript>Enable JavaScript for the interactive workshop.</noscript>
    <h2>How to use</h2><ol>${steps.map(([name,text]) => `<li><strong>${escape(name)}</strong> ${escape(text)}</li>`).join("")}</ol>
    <h2>Frequently asked questions</h2>${faq.map(([q,a]) => `<details><summary>${escape(q)}</summary><p>${escape(a)}</p></details>`).join("")}
    <nav aria-label="Workshop tools"><a href="/manuals">Historical engine manuals</a> · ${Object.entries(routes).map(([id, slug]) => `<a href="/${slug}">${escape(pages[id].title)}</a>`).join(" · ")}</nav>
  </main>`;
  return template.replace(/<title>.*?<\/title>/, () => head).replace('<div id="app"></div>', () => '<div id="app">' + html + '</div>');
}

export function guidePages() {
  return {
    name: "workshop-guides",
    apply: "build",
    async writeBundle({ dir }) {
      const template = await readFile(join(dir, "index.html"), "utf8");
      await Promise.all(Object.keys(pages).map(async key => {
        const slug = routes[key] || "index";
        await writeFile(join(dir, slug + ".html"), guidePage(template, key));
      }));
      const manualUrls = await writeManuals(dir);
      const urls = [...Object.keys(pages).map(key => pageMetadata(key).url), ...manualUrls]
        .map(url => `<url><loc>${escape(url)}</loc></url>`).join("\n");
      await writeFile(join(dir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
      await writeFile(join(dir, "sitemap.xml"), `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    },
  };
}
