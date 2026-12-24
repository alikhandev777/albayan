import { Inject, Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import { and, eq, lt, lte, sql } from "drizzle-orm";
import { outboxEvents, type Database } from "@albayan/database";
import { DB } from "../database/database.module";
import { background } from "../common/background";
import { ENV, type Env } from "../config/env";
import { EmailService } from "./email.service";
import { renderContactEmail, renderRfqSubmittedEmail, type RfqSubmittedPayload } from "./rfq-email.template";

const MAX_ATTEMPTS = 8;
const STUCK_AFTER_MINUTES = 5;

/**
 * Transactional-outbox consumer. Events are written in the same transaction as the business change; this worker
 * delivers them after commit with retry/backoff. `FOR UPDATE SKIP LOCKED` makes concurrent workers safe, and a send
 * failure never affects the already-committed RFQ.
 */
@Injectable()
export class NotificationsService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Outbox");
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    @Inject(EmailService) private readonly email: EmailService,
  ) {}

  onModuleInit(): void {
    if (this.env.NODE_ENV === "test") return;
    this.timer = setInterval(() => void this.processPending(), 15_000);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Fire-and-forget nudge right after commit so staff are notified within seconds, not at the next poll. */
  kick(): void {
    // `background` keeps a serverless invocation alive until delivery finishes; on a normal server it just runs.
    background(
      new Promise<void>((resolve) => setImmediate(resolve))
        .then(() => this.processPending())
        .catch((err) => this.logger.error({ err }, "outbox kick failed")),
    );
  }

  async processPending(limit = 10): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      await this.db
        .update(outboxEvents)
        .set({ status: "PENDING" })
        .where(and(eq(outboxEvents.status, "PROCESSING"), lt(outboxEvents.nextAttemptAt, sql`now() - make_interval(mins => ${STUCK_AFTER_MINUTES})`)));

      const claimed = await this.db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(outboxEvents)
          .where(and(eq(outboxEvents.status, "PENDING"), lte(outboxEvents.nextAttemptAt, new Date())))
          .orderBy(outboxEvents.createdAt, outboxEvents.id)
          .limit(limit)
          .for("update", { skipLocked: true });
        for (const r of rows) {
          await tx.update(outboxEvents).set({ status: "PROCESSING", nextAttemptAt: new Date() }).where(eq(outboxEvents.id, r.id));
        }
        return rows;
      });

      for (const event of claimed) {
        try {
          await this.deliver(event.topic, event.payload);
          await this.db.update(outboxEvents).set({ status: "SENT", processedAt: new Date(), lastError: null }).where(eq(outboxEvents.id, event.id));
        } catch (err) {
          const attempts = event.attempts + 1;
          const message = err instanceof Error ? err.message.slice(0, 500) : "unknown error";
          const dead = attempts >= MAX_ATTEMPTS;
          await this.db
            .update(outboxEvents)
            .set({
              status: dead ? "FAILED" : "PENDING",
              attempts,
              lastError: message,
              nextAttemptAt: new Date(Date.now() + Math.min(2 ** attempts, 60) * 60_000),
            })
            .where(eq(outboxEvents.id, event.id));
          this.logger.warn(`outbox event ${event.id} (${event.topic}) failed attempt ${attempts}: ${message}`);
        }
      }
      return claimed.length;
    } finally {
      this.running = false;
    }
  }

  private async deliver(topic: string, payload: Record<string, unknown>): Promise<void> {
    if (topic === "rfq.submitted") {
      if (!this.env.SALES_EMAIL && this.env.EMAIL_DRIVER === "brevo") throw new Error("SALES_EMAIL is not configured");
      const p = payload as unknown as RfqSubmittedPayload;
      const mail = renderRfqSubmittedEmail(p, this.env.ADMIN_URL);
      await this.email.send({ to: this.env.SALES_EMAIL || "sales@invalid.local", ...mail, ...(p.email ? { replyTo: p.email } : {}) });
      return;
    }
    if (topic === "contact.received") {
      const p = payload as { id: string; name: string; email: string | null; phone: string | null; message: string };
      const mail = renderContactEmail(p, this.env.ADMIN_URL);
      await this.email.send({ to: this.env.SALES_EMAIL || "sales@invalid.local", ...mail, ...(p.email ? { replyTo: p.email } : {}) });
      return;
    }
    if (topic === "web.revalidate") {
      // Not configured (e.g. local dev without the web app): nothing to purge.
      if (!this.env.REVALIDATE_SECRET) return;
      const res = await fetch(`${this.env.WEB_URL.replace(/\/$/, "")}/api/revalidate`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-revalidate-secret": this.env.REVALIDATE_SECRET },
        body: JSON.stringify({ tags: payload.tags }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) throw new Error(`web revalidate responded ${res.status}`);
      return;
    }
    // Unknown topics are not retried forever: surface loudly instead.
    throw new Error(`No handler for outbox topic "${topic}"`);
  }
}
