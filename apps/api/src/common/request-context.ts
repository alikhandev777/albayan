import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { FastifyRequest } from "fastify";

export type Principal = {
  userId: string;
  email: string;
  name: string;
  roleKeys: string[];
  permissions: ReadonlySet<string>;
};

declare module "fastify" {
  interface FastifyRequest {
    principal?: Principal;
  }
}

/** Metadata attached to every audit entry. */
export type AuditContext = {
  actorId: string | null;
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
};

export function auditContextOf(req: FastifyRequest): AuditContext {
  return {
    actorId: req.principal?.userId ?? null,
    ip: req.ip || null,
    userAgent: (req.headers["user-agent"] ?? "").toString().slice(0, 300) || null,
    requestId: req.id ? String(req.id) : null,
  };
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): Principal => {
  const req = ctx.switchToHttp().getRequest<FastifyRequest>();
  if (!req.principal) throw new Error("CurrentUser used on a route that is not authenticated");
  return req.principal;
});

export const Audit = createParamDecorator((_: unknown, ctx: ExecutionContext): AuditContext =>
  auditContextOf(ctx.switchToHttp().getRequest<FastifyRequest>()),
);
