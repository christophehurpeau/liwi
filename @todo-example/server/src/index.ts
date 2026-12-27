import "nightingale-app-console";
import Alp from "alp-node";
import { createWsServer } from "liwi-resources-websocket-server";
import { resourcesServerService } from "./resources/index.ts";
import { mongoConnection } from "./stores/index.ts";

// refuse to start without a database. Explicitly: nightingale-app-console only
// logs an uncaught rejection
// oxlint-disable-next-line unicorn/no-process-exit
await mongoConnection.getConnection().catch(() => process.exit(1));

const app = new Alp();

const server = await app.start(() => {
  // init
  // call here any init app

  // middlewares
  app.servePublic();
  app.catchErrors();
});

const wss = createWsServer(
  server,
  "/ws",
  resourcesServerService,
  () => undefined,
  {
    maxPayload: 1024 * 1024,
    maxSubscriptions: 100,
    rateLimit: { maxMessages: 200, intervalMs: 10_000 },
    maxBufferedAmount: 16 * 1024 * 1024,
  },
);

const cleanup = (): void => {
  server.close();
  if (wss) wss.close();
  app.close();
};

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
