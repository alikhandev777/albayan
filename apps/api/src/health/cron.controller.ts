import { Controller, Get, HttpCode, Inject, Req } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { FastifyRequest } from "fastify";
import { timingSafeEqual } from "node:crypto";
import { Public } from "../auth/auth.decorators";
import { AppError } from "../common/errors";
import { IdempotencyService } from "../common/idempotency.service";
import { ENV, type Env } from "../config/env";
import { NotificationsService } from "../notifications/notifications.service";
import { UploadsService } from "../uploads/uploads.service";

/**
 * Scheduled maintenance (docs/deployment.md "Operations"): retry undelivered outbox events, purge expired idempotency
 * keys and expire abandoned uploads. Called by Vercel Cron (vercel.json) or any scheduler that can send
 * `Authorization: Bearer $CRON_SECRET`. Not part of the public contract.
 */
@ApiExcludeController()
@Controller("api/v1/internal")
export class CronController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(NotificationsService) private readonly outbox: NotificationsService,
    @Inject(IdempotencyService) private readonly idempotency: IdempotencyService,
    @Inject(UploadsService) private readonly uploads: UploadsService,
  ) {}

  @Public()
  @Get("cron")
  @HttpCode(200)
  async run(@Req() req: FastifyRequest): Promise<{ status: "ok"; delivered: number; idempotencyPurged: number; uploadsExpired: number }> {
    this.authorize(req.headers.authorization);
    let delivered = 0;
    // Drain in batches, bounded so one run stays well inside the function time limit.
    for (let i = 0; i < 10; i++) {
      const n = await this.outbox.processPending(25);
      delivered += n;
      if (n === 0) break;
    }
    const idempotencyPurged = await this.idempotency.purgeExpired();
    const uploadsExpired = await this.uploads.cleanupExpired();
    return { status: "ok", delivered, idempotencyPurged, uploadsExpired };
  }

  private authorize(header: string | undefined): void {
    const secret = this.env.CRON_SECRET;
    // Without a configured secret the endpoint does not exist.
    if (!secret) throw new AppError(404, "NOT_FOUND", "Not found.");
    const given = Buffer.from(header ?? "");
    const expected = Buffer.from(`Bearer ${secret}`);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new AppError(401, "AUTH_REQUIRED", "Authentication required.");
    }
  }
}
