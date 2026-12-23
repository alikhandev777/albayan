import { Logger } from "@nestjs/common";
import { createApp } from "./bootstrap";
import { loadEnv } from "./config/env";

async function main(): Promise<void> {
  const env = loadEnv();
  const app = await createApp(env);
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  Logger.log(`API listening on :${env.PORT} (${env.NODE_ENV})`, "bootstrap");
}

main().catch((err) => {
  // Env validation errors are explicit and secret-free; print them and exit non-zero.
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
