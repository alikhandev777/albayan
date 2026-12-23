import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { AppError } from "../common/errors";
import { ENV, type Env } from "../config/env";
import { RATE_LIMIT_POLICY, type RateLimitPolicyName } from "./auth.decorators";

type Policy = { max: number; windowMs: number };

/** Strict limits on write/auth endpoints, generous on reads. */
export const RATE_POLICIES: Record<RateLimitPolicyName, Policy> = {
  "public-read": { max: 300, windowMs: 60_000 },
  search: { max: 60, windowMs: 60_000 },
  "rfq-submit": { max: 8, windowMs: 10 * 60_000 },
  "upload-authorize": { max: 40, windowMs: 10 * 60_000 },
  contact: { max: 6, windowMs: 10 * 60_000 },
  login: { max: 10, windowMs: 15 * 60_000 },
  refresh: { max: 60, windowMs: 60_000 },
};

/**
 * Fixed-window in-memory limiter keyed by (policy, client ip). Per-instance by design: it bounds abuse without
 * adding infrastructure; put a shared store behind `consume` if the API is scaled horizontally.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = Date.now();

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ENV) private readonly env: Env,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const name =
      this.reflector.getAllAndOverride<RateLimitPolicyName | undefined>(RATE_LIMIT_POLICY, [context.getHandler(), context.getClass()]) ??
      undefined;
    if (!name || this.env.RATE_LIMIT_DISABLED) return true;
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    this.consume(name, req.ip || "unknown");
    return true;
  }

  consume(name: RateLimitPolicyName, client: string, now = Date.now()): void {
    const policy = RATE_POLICIES[name];
    this.sweep(now);
    const key = `${name}:${client}`;
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + policy.windowMs });
      return;
    }
    bucket.count += 1;
    if (bucket.count > policy.max) {
      throw new AppError(429, "RATE_LIMITED", "Too many requests. Please wait and try again.", {
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      });
    }
  }

  private sweep(now: number): void {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [k, v] of this.buckets) if (v.resetAt <= now) this.buckets.delete(k);
  }
}
