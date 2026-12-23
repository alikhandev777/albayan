/**
 * Writes the OpenAPI contract from the real Nest app (so docs can never drift from behaviour).
 * Needs no database connection: providers are created, nothing is queried.
 */
import { exportPKCS8, exportSPKI, generateKeyPair } from "jose";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildOpenApi, createApp } from "../src/bootstrap";
import { loadEnv } from "../src/config/env";

async function main(): Promise<void> {
  const { publicKey, privateKey } = await generateKeyPair("EdDSA", { extractable: true });
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://unused@127.0.0.1:1/unused",
    JWT_ACTIVE_KID: "openapi",
    JWT_PRIVATE_KEY: await exportPKCS8(privateKey),
    JWT_PUBLIC_KEYS_JSON: JSON.stringify({ openapi: await exportSPKI(publicKey) }),
    STORAGE_DRIVER: "memory",
    EMAIL_DRIVER: "none",
    CORS_ALLOWED_ORIGINS: "http://localhost:3001",
  } as NodeJS.ProcessEnv);
  
  const app = await createApp(env, { logger: false });
  await app.init();
  const doc = buildOpenApi(app);
  const out = path.resolve(__dirname, "../../../packages/contracts/openapi.json");
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(doc, null, 2)}\n`);
  await app.close();
  console.log(`OpenAPI written: ${out} (${Object.keys(doc.paths ?? {}).length} paths)`);
  process.exit(0);
  
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
