import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Inject, Logger } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodValidationException } from "nestjs-zod";
import { AppError, type ErrorCode } from "./errors";
import { asPgError, PG } from "./pg-error";
import { ENV, type Env } from "../config/env";

type Body = { statusCode: number; code: ErrorCode; message: string; details?: unknown; requestId?: string };

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("Exceptions");

  constructor(@Inject(ENV) private readonly env: Env) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest>();
    const body = this.toBody(exception);
    body.requestId = request.id;

    if (body.statusCode >= 500) {
      // Never leak internals to clients; the stack goes to logs only.
      const cause = (exception as { cause?: { message?: string; code?: string; detail?: string } } | null)?.cause;
      this.logger.error({ err: exception, cause: cause ? `${cause.code ?? ""} ${cause.message ?? ""} ${cause.detail ?? ""}` : undefined, requestId: request.id, route: request.routeOptions?.url }, "unhandled error");
    }
    if (body.statusCode === 429 && typeof body.details === "object" && body.details && "retryAfterSeconds" in body.details) {
      void reply.header("retry-after", String((body.details as { retryAfterSeconds: number }).retryAfterSeconds));
    }
    void reply.status(body.statusCode).send(body);
  }

  private toBody(exception: unknown): Body {
    if (exception instanceof AppError) {
      return { statusCode: exception.statusCode, code: exception.code, message: exception.message, details: exception.details };
    }
    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError() as { issues?: Array<{ path: PropertyKey[]; message: string; code: string }> };
      const issues = (zodError.issues ?? []).map((i) => ({ path: i.path.map(String).join("."), message: i.message, code: i.code }));
      return { statusCode: 400, code: "VALIDATION_FAILED", message: "The request is not valid.", details: { issues } };
    }
    const pg = asPgError(exception);
    if (pg) {
      switch (pg.code) {
        case PG.UNIQUE_VIOLATION:
          return { statusCode: 409, code: "UNIQUE_VIOLATION", message: "A record with the same unique value already exists.", details: { constraint: pg.constraint_name } };
        case PG.FOREIGN_KEY_VIOLATION:
          return { statusCode: 409, code: "REFERENCE_VIOLATION", message: "The record references data that does not exist or is still in use.", details: { constraint: pg.constraint_name } };
        case PG.CHECK_VIOLATION:
          return {
            statusCode: 422,
            code: pg.constraint_name === "categories_no_cycle" ? "CATEGORY_CYCLE" : "NOT_PUBLISHABLE",
            message: "The change violates a data integrity rule.",
            details: { constraint: pg.constraint_name },
          };
      }
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message = typeof res === "string" ? res : ((res as { message?: unknown }).message as string | undefined) ?? exception.message;
      const code: ErrorCode =
        status === 401 ? "AUTH_REQUIRED" : status === 403 ? "PERMISSION_DENIED" : status === 404 ? "NOT_FOUND" : status === 413 ? "PAYLOAD_TOO_LARGE" : status === 429 ? "RATE_LIMITED" : "BAD_REQUEST";
      return { statusCode: status, code, message: Array.isArray(message) ? message.join("; ") : String(message) };
    }
    return { statusCode: 500, code: "INTERNAL_ERROR", message: "An unexpected error occurred." };
  }
}
