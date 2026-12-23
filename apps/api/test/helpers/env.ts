import { exportPKCS8, exportSPKI, generateKeyPair } from "jose";
import { loadEnv, type Env } from "../../src/config/env";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://albayan@127.0.0.1:54329/albayan_test";

let cached: Promise<{ kid: string; privatePem: string; publicPem: string }> | null = null;
export function testKeys() {
  cached ??= (async () => {
    const { publicKey, privateKey } = await generateKeyPair("EdDSA", { extractable: true });
    return { kid: "test-key-1", privatePem: await exportPKCS8(privateKey), publicPem: await exportSPKI(publicKey) };
  })();
  return cached;
}

export async function testEnv(overrides: Record<string, string> = {}): Promise<Env> {
  const k = await testKeys();
  return loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: TEST_DATABASE_URL,
    DB_POOL_MAX: "20",
    JWT_ACTIVE_KID: k.kid,
    JWT_PRIVATE_KEY: k.privatePem,
    JWT_PUBLIC_KEYS_JSON: JSON.stringify({ [k.kid]: k.publicPem }),
    STORAGE_DRIVER: "memory",
    EMAIL_DRIVER: "none",
    RATE_LIMIT_DISABLED: "true",
    CORS_ALLOWED_ORIGINS: "http://localhost:3001",
    ...overrides,
  } as NodeJS.ProcessEnv);
}
