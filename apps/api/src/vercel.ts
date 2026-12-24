import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { createApp } from "./bootstrap";
import { background } from "./common/background";
import { loadEnv } from "./config/env";
import { NotificationsService } from "./notifications/notifications.service";

/**
 * Vercel serverless entry point. The Nest/Fastify app is created once per function instance and reused across
 * invocations; each request is handed to Fastify's own HTTP handler (the pattern from Fastify's serverless guide).
 *
 * The long-running server (`main.ts`) polls the transactional outbox every 15 s. Serverless instances cannot be
 * trusted to stay alive between requests, so here the outbox is drained right after every state-changing request
 * instead (RFQ emails, contact emails and web cache revalidation after admin edits), and a daily Vercel Cron call
 * (`/api/v1/internal/cron`) retries anything that failed.
 */
let instance: Promise<FastifyInstance> | null = null;

async function boot(): Promise<FastifyInstance> {
  // Deployed on Vercel (production or preview) means production rules: secure cookies, R2 storage, no Swagger.
  // Done here rather than as a project env var, because NODE_ENV=production at install time makes pnpm skip the
  // devDependencies the build needs (tsup).
  if (process.env.VERCEL_ENV && process.env.NODE_ENV !== "test") process.env.NODE_ENV = "production";
  const env = loadEnv();
  const app = await createApp(env);
  const fastify = app.getHttpAdapter().getInstance() as unknown as FastifyInstance;
  const outbox = app.get(NotificationsService);
  fastify.addHook("onResponse", async (req) => {
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      background(outbox.processPending().catch(() => 0));
    }
  });
  await app.init();
  await fastify.ready();
  return fastify;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    instance ??= boot();
    const fastify = await instance;
    await new Promise<void>((resolve) => {
      res.on("finish", resolve);
      res.on("close", resolve);
      fastify.server.emit("request", req, res);
    });
  } catch (err) {
    // A failed boot (usually invalid environment variables) is retried on the next request, not cached forever.
    instance = null;
    console.error(err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Service unavailable." } }));
    }
  }
}
