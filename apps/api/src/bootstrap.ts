import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import fastifyCookie from "@fastify/cookie";
import fastifyHelmet from "@fastify/helmet";
import { randomUUID } from "node:crypto";
import { cleanupOpenApiDoc } from "nestjs-zod";
import { AppModule } from "./app.module";
import type { Env } from "./config/env";

const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export async function createApp(env: Env, opts: { logger?: boolean } = {}): Promise<NestFastifyApplication> {
  const adapter = new FastifyAdapter({
    trustProxy: env.TRUST_PROXY,
    // Explicit limit for JSON bodies. Files never flow through the API (presigned direct upload).
    bodyLimit: 1 * 1024 * 1024,
    genReqId: (req: { headers: Record<string, string | string[] | undefined> }) => {
      const given = req.headers["x-request-id"];
      return typeof given === "string" && REQUEST_ID.test(given) ? given : randomUUID();
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule.forRoot(env), adapter, {
    logger: opts.logger === false ? false : ["error", "warn", "log"],
  });

  const fastify = app.getHttpAdapter().getInstance();

  await app.register(fastifyCookie);
  await app.register(fastifyHelmet, {
    // JSON API: nothing should ever be framed, sniffed or embedded.
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: "same-site" },
  });

  fastify.addHook("onSend", async (req, reply) => {
    void reply.header("x-request-id", String(req.id));
  });
  // Structured access log without bodies, query strings or headers (PII safe).
  fastify.addHook("onResponse", async (req, reply) => {
    if (opts.logger === false) return;
    Logger.log(
      JSON.stringify({
        requestId: req.id,
        method: req.method,
        route: req.routeOptions?.url ?? "unmatched",
        status: reply.statusCode,
        ms: Math.round(reply.elapsedTime),
        actor: req.principal?.userId,
      }),
      "http",
    );
  });

  // Raw bodies for the local dev presigned-upload stand-in only (S3/R2 handles real uploads directly).
  if (env.STORAGE_DRIVER !== "s3") {
    for (const type of ["image/jpeg", "image/png", "image/webp", "application/pdf", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream"]) {
      fastify.addContentTypeParser(type, { parseAs: "buffer", bodyLimit: Math.max(env.UPLOAD_MAX_DOCUMENT_BYTES, env.UPLOAD_MAX_IMAGE_BYTES) }, (_req, body, done) => done(null, body));
    }
  }

  const origins = new Set([...env.CORS_ALLOWED_ORIGINS, env.WEB_URL, env.ADMIN_URL].map((o) => o.replace(/\/$/, "")));
  app.enableCors({
    // Never "*": credentials (the refresh cookie) are only ever allowed for approved origins.
    origin: (origin, cb) => cb(null, !origin || origins.has(origin.replace(/\/$/, ""))),
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type", "authorization", "idempotency-key", "x-csrf-token", "x-request-id"],
    exposedHeaders: ["x-request-id", "idempotent-replay", "retry-after"],
    maxAge: 600,
  });

  app.enableShutdownHooks();

  const swaggerOn = env.SWAGGER_ENABLED ?? env.NODE_ENV !== "production";
  if (swaggerOn) {
    const doc = buildOpenApi(app);
    SwaggerModule.setup("docs", app, doc, { ui: false, jsonDocumentUrl: "docs/openapi.json" });
  }
  return app;
}

export function buildOpenApi(app: NestFastifyApplication) {
  const config = new DocumentBuilder()
    .setTitle("Albayan API")
    .setDescription("Catalogue, quotation (RFQ) and CMS API for Albayan Diamond Trading Est.")
    .setVersion("1.0.0")
    // zod emits JSON Schema 2020-12, which is only valid inside an OpenAPI 3.1 document.
    .setOpenAPIVersion("3.1.0")
    .addBearerAuth()
    .build();
  // operationId drives the generated function/hook names, e.g. publicCatalogue_products -> publicCatalogueProducts.
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey: string, methodKey: string) => `${controllerKey.replace(/Controller$/, "")}_${methodKey}`,
  });
  return withPathParams(cleanupOpenApiDoc(document));
}

type Operation = { parameters?: Array<{ name: string; in: string }> };

/**
 * esbuild-based runtimes emit no `design:paramtypes`, so Nest cannot describe @Param() arguments on its own.
 * Every `{name}` in a route template is therefore declared here, guaranteeing the contract (and the generated
 * clients) always carry typed path parameters. Ids are UUIDs; everything else (slug, key) is a plain string.
 */
function withPathParams<T extends { paths?: Record<string, unknown> }>(doc: T): T {
  for (const [route, item] of Object.entries(doc.paths ?? {})) {
    const names = [...route.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
    for (const op of Object.values(item as Record<string, Operation>)) {
      if (!op || typeof op !== "object") continue;
      const have = new Set((op.parameters ?? []).filter((p) => p.in === "path").map((p) => p.name));
      for (const name of names.filter((n) => !have.has(n))) {
        (op.parameters ??= []).push({ name, in: "path", required: true, schema: /^(id|\w+Id)$/.test(name) ? { type: "string", format: "uuid" } : { type: "string" } } as never);
      }
    }
  }
  return doc;
}
