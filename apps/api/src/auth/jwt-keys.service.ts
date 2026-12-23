import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { decodeProtectedHeader, errors as joseErrors, importPKCS8, importSPKI, jwtVerify, SignJWT, type CryptoKey } from "jose";
import { ENV, type Env } from "../config/env";
import { unauthorized } from "../common/errors";

export const JWT_ISSUER = "albayan-api";
export const JWT_AUDIENCE = "albayan-admin";
const ALG = "EdDSA";

export type AccessClaims = { sub: string };

const normalizePem = (pem: string) => pem.replace(/\\n/g, "\n").trim();

/**
 * Asymmetric (EdDSA) signing with `kid`. Rotation: add the new public key to JWT_PUBLIC_KEYS_JSON, switch
 * JWT_ACTIVE_KID/JWT_PRIVATE_KEY, and keep the old public key until its access tokens expire.
 */
@Injectable()
export class JwtKeysService implements OnModuleInit {
  private privateKey!: CryptoKey;
  private publicKeys = new Map<string, CryptoKey>();

  constructor(@Inject(ENV) private readonly env: Env) {}

  async onModuleInit(): Promise<void> {
    this.privateKey = await importPKCS8(normalizePem(this.env.JWT_PRIVATE_KEY), ALG);
    let parsed: unknown;
    try {
      parsed = JSON.parse(this.env.JWT_PUBLIC_KEYS_JSON);
    } catch {
      throw new Error("JWT_PUBLIC_KEYS_JSON must be a JSON object of { kid: spkiPem }");
    }
    if (typeof parsed !== "object" || parsed === null) throw new Error("JWT_PUBLIC_KEYS_JSON must be an object");
    for (const [kid, pem] of Object.entries(parsed)) {
      if (typeof pem !== "string") throw new Error(`JWT public key ${kid} must be a PEM string`);
      this.publicKeys.set(kid, await importSPKI(normalizePem(pem), ALG));
    }
    if (!this.publicKeys.has(this.env.JWT_ACTIVE_KID)) {
      throw new Error("JWT_PUBLIC_KEYS_JSON must contain the JWT_ACTIVE_KID public key");
    }
  }

  async signAccessToken(userId: string): Promise<{ token: string; expiresIn: number }> {
    const expiresIn = this.env.ACCESS_TOKEN_TTL_SECONDS;
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: ALG, kid: this.env.JWT_ACTIVE_KID, typ: "JWT" })
      .setSubject(userId)
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${expiresIn}s`)
      .sign(this.privateKey);
    return { token, expiresIn };
  }

  async verifyAccessToken(token: string): Promise<AccessClaims> {
    try {
      const { kid, alg } = decodeProtectedHeader(token);
      if (alg !== ALG || !kid) throw unauthorized("AUTH_TOKEN_INVALID", "Invalid access token.");
      const key = this.publicKeys.get(kid);
      if (!key) throw unauthorized("AUTH_TOKEN_INVALID", "Invalid access token.");
      const { payload } = await jwtVerify(token, key, {
        algorithms: [ALG],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        requiredClaims: ["sub", "exp"],
      });
      if (!payload.sub) throw unauthorized("AUTH_TOKEN_INVALID", "Invalid access token.");
      return { sub: payload.sub };
    } catch (err) {
      if (err instanceof joseErrors.JWTExpired) throw unauthorized("AUTH_TOKEN_EXPIRED", "The access token has expired.");
      if (err && typeof err === "object" && "statusCode" in err) throw err;
      throw unauthorized("AUTH_TOKEN_INVALID", "Invalid access token.");
    }
  }
}
