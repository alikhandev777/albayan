/**
 * Prints a fresh EdDSA (Ed25519) signing key set as .env lines.
 * Rotation: generate a new key, ADD its public key to JWT_PUBLIC_KEYS_JSON next to the old one, then switch
 * JWT_ACTIVE_KID/JWT_PRIVATE_KEY. Remove the old public key once its access tokens (ACCESS_TOKEN_TTL_SECONDS) expire.
 */
import { exportPKCS8, exportSPKI, generateKeyPair } from "jose";

async function main(): Promise<void> {
  const kid = process.argv[2] ?? `auth-${new Date().toISOString().slice(0, 7)}`;
  const { publicKey, privateKey } = await generateKeyPair("EdDSA", { extractable: true });
  const priv = (await exportPKCS8(privateKey)).trim().replace(/\n/g, "\\n");
  const pub = (await exportSPKI(publicKey)).trim().replace(/\n/g, "\\n");
  
  console.log(`JWT_ACTIVE_KID=${kid}`);
  console.log(`JWT_PRIVATE_KEY="${priv}"`);
  console.log(`JWT_PUBLIC_KEYS_JSON='${JSON.stringify({ [kid]: pub })}'`);
  
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
