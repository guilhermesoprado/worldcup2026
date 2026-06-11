import { createApp } from "./app.js";
import { initializeDatabase } from "./data/store.js";
import { env } from "./lib/env.js";

async function start() {
  await initializeDatabase();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
