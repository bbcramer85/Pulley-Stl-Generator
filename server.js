import http from "node:http";
import serveHandler from "serve-handler";
import { counterFilePath, createCounterHandler, createCounterStore } from "./server/counters.js";

const port = Number(process.env.PORT) || 4173;
const host = "0.0.0.0";

const handleCounters = createCounterHandler(createCounterStore(counterFilePath()));

const server = http.createServer(async (request, response) => {
  if (await handleCounters(request, response)) return;
  return serveHandler(request, response, {
    public: "dist",
    cleanUrls: true,
  });
});

server.listen(port, host, () => {
  console.log(`Mechanical STL Generator listening on ${host}:${port}`);
});
