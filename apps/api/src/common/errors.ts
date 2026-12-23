/** Stable machine-readable error codes. The frontend reacts to `code`, never to message strings. */
export type ErrorCode =
  | "VALIDATION_FAILED"
  | "BAD_REQUEST"
  | "AUTH_REQUIRED"
  | "AUTH_INVALID_CREDENTIALS"
  | "AUTH_ACCOUNT_LOCKED"
  | "AUTH_TOKEN_INVALID"
  | "AUTH_TOKEN_EXPIRED"
  | "AUTH_SESSION_REVOKED"
  | "AUTH_REFRESH_RACE"
  | "AUTH_CSRF_FAILED"
  | "PERMISSION_DENIED"
  | "NOT_FOUND"
  | "PRODUCT_NOT_FOUND"
  | "PRODUCT_VERSION_CONFLICT"
  | "VERSION_CONFLICT"
  | "UNIQUE_VIOLATION"
  | "REFERENCE_VIOLATION"
  | "IN_USE"
  | "CATEGORY_CYCLE"
  | "NOT_PUBLISHABLE"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "IDEMPOTENCY_KEY_REUSED"
  | "RFQ_INVALID_ITEM"
  | "RFQ_INVALID_ATTACHMENT"
  | "RFQ_INVALID_TRANSITION"
  | "INVALID_UPLOAD_TYPE"
  | "UPLOAD_TOO_LARGE"
  | "UPLOAD_NOT_FOUND"
  | "UPLOAD_NOT_UPLOADED"
  | "UPLOAD_EXPIRED"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (code: ErrorCode, message: string, details?: Record<string, unknown>) =>
  new AppError(400, code, message, details);
export const unauthorized = (code: ErrorCode, message: string) => new AppError(401, code, message);
export const forbidden = (message = "You do not have permission to perform this action.") =>
  new AppError(403, "PERMISSION_DENIED", message);
export const notFound = (message = "Resource not found.", code: ErrorCode = "NOT_FOUND") =>
  new AppError(404, code, message);
export const conflict = (code: ErrorCode, message: string, details?: Record<string, unknown>) =>
  new AppError(409, code, message, details);
export const unprocessable = (code: ErrorCode, message: string, details?: Record<string, unknown>) =>
  new AppError(422, code, message, details);
