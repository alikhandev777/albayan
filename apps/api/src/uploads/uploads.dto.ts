import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { UPLOAD_TYPES } from "@albayan/validation";

export const ATTACHMENT_PURPOSES = ["PRODUCT_LIST", "FLOOR_PLAN", "SKETCH", "PHOTO", "NAMEPLATE", "PRODUCT_LABEL", "OTHER"] as const;

export const authorizeUploadSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().toLowerCase().max(120),
  sizeBytes: z.number().int().positive().max(100 * 1024 * 1024),
  purpose: z.enum(ATTACHMENT_PURPOSES).default("OTHER"),
});
export class AuthorizeUploadDto extends createZodDto(authorizeUploadSchema) {}

export const authorizeMediaUploadSchema = authorizeUploadSchema.omit({ purpose: true });
export class AuthorizeMediaUploadDto extends createZodDto(authorizeMediaUploadSchema) {}

export const authorizeUploadResponseSchema = z.object({
  uploadId: z.string().uuid(),
  /** Proof of ownership. Shown once; send it back on finalize and when submitting the RFQ. */
  uploadToken: z.string(),
  upload: z.object({
    url: z.string().url(),
    method: z.literal("PUT"),
    headers: z.record(z.string(), z.string()),
  }),
  expiresAt: z.string().datetime(),
  maxBytes: z.number().int(),
});
export class AuthorizeUploadResponseDto extends createZodDto(authorizeUploadResponseSchema) {}

export const finalizeUploadSchema = z.object({ uploadToken: z.string().min(20).max(200) });
export class FinalizeUploadDto extends createZodDto(finalizeUploadSchema) {}

export const finalizeUploadResponseSchema = z.object({
  uploadId: z.string().uuid(),
  status: z.enum(["FINALIZED", "ATTACHED"]),
  filename: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  mediaId: z.string().uuid(),
});
export class FinalizeUploadResponseDto extends createZodDto(finalizeUploadResponseSchema) {}

export const allowedMimeList = Object.keys(UPLOAD_TYPES);
