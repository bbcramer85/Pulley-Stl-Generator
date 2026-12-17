import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { guidePages } from "./server/guide-pages.js";
import { localManuals } from "./server/manual-pages.js";
import { counterFilePath, createCounterHandler, createCounterStore } from "./server/counters.js";

function localCounters() {
  const install = (server) => {
    const handleCounters = createCounterHandler(createCounterStore(counterFilePath()), { localPreview: true });
    server.middlewares.use(async (request, response, next) => {
      if (!await handleCounters(request, response)) next();
    });
  };
  return {
    name: "local-counters",
    configureServer: install,
    configurePreviewServer: install,
  };
}

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: { input: ["index.html", "hit-and-miss/index.html"] },
  },
  plugins: [svelte(), localCounters(), guidePages(), {
    name: "manual-preview", configureServer: localManuals, configurePreviewServer: localManuals,
  }],
  server: {
    host: "0.0.0.0",
  },
  preview: {
    host: "0.0.0.0",
  },
});
