import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { guidePages } from "./server/guide-pages.js";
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
  plugins: [svelte(), localCounters(), guidePages()],
  server: {
    host: "0.0.0.0",
  },
  preview: {
    host: "0.0.0.0",
  },
});
