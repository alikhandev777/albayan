import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1");

const csv = z
  .string()
  .default("")
  .transform((v) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

const url = z.string().url();

/** Hosting platforms and CI files sometimes keep the quotes around multi-line / JSON values; strip one matching pair. */
const unquoted = z.string().transform((v) => v.replace(/^(['"])([\s\S]*)\1$/, "$2"));

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.string().min(1),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

    WEB_URL: url.default("http://localhost:3000"),
    ADMIN_URL: url.default("http://localhost:3001"),
    API_URL: url.default("http://localhost:4000"),
    CORS_ALLOWED_ORIGINS: csv,

    JWT_ACTIVE_KID: z.string().min(1),
    JWT_PRIVATE_KEY: unquoted.pipe(z.string().min(1)),
    JWT_PUBLIC_KEYS_JSON: unquoted.pipe(z.string().min(2)),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(60).default(14),
    COOKIE_DOMAIN: z.string().optional().default(""),
    COOKIE_SECURE: bool.default(false),
    COOKIE_SAMESITE: z.enum(["strict", "lax", "none"]).default("lax"),

    STORAGE_DRIVER: z.enum(["s3", "local", "memory"]).default("local"),
    R2_ACCOUNT_ID: z.string().optional().default(""),
    R2_ACCESS_KEY_ID: z.string().optional().default(""),
    R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
    R2_BUCKET_PUBLIC: z.string().optional().default(""),
    R2_BUCKET_PRIVATE: z.string().optional().default(""),
    R2_PUBLIC_BASE_URL: z.string().optional().default(""),
    /**
     * Any other S3-compatible store (e.g. Neon Object Storage): its endpoint URL. Empty = Cloudflare R2, derived from
     * R2_ACCOUNT_ID. The R2_* key and bucket variables are used either way.
     */
    S3_ENDPOINT: z.string().optional().default(""),
    S3_REGION: z.string().optional().default("auto"),
    /** Path-style addressing (https://endpoint/bucket/key). Required by Neon Object Storage. */
    S3_FORCE_PATH_STYLE: bool.default(false),
    UPLOAD_MAX_IMAGE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    UPLOAD_MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(20 * 1024 * 1024),
    RFQ_MAX_TOTAL_UPLOAD_BYTES: z.coerce.number().int().positive().default(60 * 1024 * 1024),

    EMAIL_DRIVER: z.enum(["console", "brevo", "none"]).default("console"),
    BREVO_API_KEY: z.string().optional().default(""),
    SALES_EMAIL: z.string().optional().default(""),
    EMAIL_FROM: z.string().optional().default(""),

    SWAGGER_ENABLED: bool.optional(),
    TRUST_PROXY: bool.default(false),
    /** Test-only escape hatch; rejected outside NODE_ENV=test. */
    RATE_LIMIT_DISABLED: bool.default(false),
    /** Shared secret the API presents to the web app to purge ISR caches after publishing. */
    REVALIDATE_SECRET: z.string().optional().default(""),
    /** Bearer secret for the scheduled maintenance endpoint (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). */
    CRON_SECRET: z.string().optional().default(""),
  })
  .superRefine((env, ctx) => {
    const prod = env.NODE_ENV === "production";
    if (env.RATE_LIMIT_DISABLED && env.NODE_ENV !== "test") {
      ctx.addIssue({ code: "custom", path: ["RATE_LIMIT_DISABLED"], message: "only allowed when NODE_ENV=test" });
    }
    if (prod && !env.COOKIE_SECURE) {
      ctx.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "must be true in production" });
    }
    if (prod && env.STORAGE_DRIVER !== "s3") {
      ctx.addIssue({ code: "custom", path: ["STORAGE_DRIVER"], message: "must be s3 in production" });
    }
    if (env.STORAGE_DRIVER === "s3") {
      const required: Array<"R2_ACCOUNT_ID" | "R2_ACCESS_KEY_ID" | "R2_SECRET_ACCESS_KEY" | "R2_BUCKET_PUBLIC" | "R2_BUCKET_PRIVATE"> = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_PUBLIC", "R2_BUCKET_PRIVATE"];
      if (!env.S3_ENDPOINT) required.unshift("R2_ACCOUNT_ID");
      for (const k of required) {
        if (!env[k]) ctx.addIssue({ code: "custom", path: [k], message: "required when STORAGE_DRIVER=s3" });
      }
    }
    if (env.EMAIL_DRIVER === "brevo") {
      for (const k of ["BREVO_API_KEY", "SALES_EMAIL", "EMAIL_FROM"] as const) {
        if (!env[k]) ctx.addIssue({ code: "custom", path: [k], message: "required when EMAIL_DRIVER=brevo" });
      }
    }
    if (env.COOKIE_SAMESITE === "none" && !env.COOKIE_SECURE) {
      ctx.addIssue({ code: "custom", path: ["COOKIE_SAMESITE"], message: "SameSite=None requires COOKIE_SECURE=true" });
    }
    if (prod && env.CORS_ALLOWED_ORIGINS.length === 0) {
      ctx.addIssue({ code: "custom", path: ["CORS_ALLOWED_ORIGINS"], message: "must list approved origins in production" });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates the environment at startup; the process refuses to boot on any problem. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  return parsed.data;
}

export const ENV = Symbol("ENV");
