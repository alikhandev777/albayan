import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { RFQ_STATUSES, RFQ_TYPES } from "./rfq.domain";
import { createRfqSchema, listRfqsQuerySchema, updateRfqStatusSchema } from "./rfq.schemas";

export class CreateRfqDto extends createZodDto(createRfqSchema) {}
export class UpdateRfqStatusDto extends createZodDto(updateRfqStatusSchema) {}
export class ListRfqsQueryDto extends createZodDto(listRfqsQuerySchema) {}

const statusEnum = z.enum(RFQ_STATUSES);
const typeEnum = z.enum(RFQ_TYPES);

export const createdRfqSchema = z.object({
  id: z.string().uuid(),
  referenceNumber: z.string(),
  status: statusEnum,
  type: typeEnum,
  submittedAt: z.string().datetime(),
});
export class CreatedRfqDto extends createZodDto(createdRfqSchema) {}

const listItemSchema = z.object({
  id: z.string().uuid(),
  referenceNumber: z.string(),
  type: typeEnum,
  status: statusEnum,
  contactName: z.string(),
  company: z.string().nullable(),
  city: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  createdAt: z.string().datetime(),
  itemCount: z.number().int(),
  attachmentCount: z.number().int(),
  version: z.number().int(),
});
export class RfqListResponseDto extends createZodDto(
  z.object({ items: z.array(listItemSchema), nextCursor: z.string().nullable(), hasMore: z.boolean() }),
) {}

const detailSchema = z.object({
  id: z.string().uuid(),
  referenceNumber: z.string(),
  type: typeEnum,
  status: statusEnum,
  contactName: z.string(),
  company: z.string().nullable(),
  department: z.string().nullable(),
  city: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  preferredLanguage: z.string().nullable(),
  preferredDeliveryDate: z.string().nullable(),
  notes: z.string().nullable(),
  privacyNoticeVersion: z.string(),
  sourceLocale: z.string(),
  submittedAt: z.string().datetime(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  version: z.number().int(),
  items: z.array(
    z.object({
      id: z.string().uuid(),
      lineNo: z.number().int(),
      productId: z.string().uuid().nullable(),
      variantId: z.string().uuid().nullable(),
      productNameSnapshot: z.string(),
      productCodeSnapshot: z.string().nullable(),
      brandSnapshot: z.string().nullable(),
      variantSnapshot: z.record(z.string(), z.unknown()).nullable(),
      specificationText: z.string().nullable(),
      isManual: z.boolean(),
      quantity: z.string(),
      unit: z.string(),
      quantityBasis: z.enum(["PACK", "PIECE", "OTHER"]),
      notes: z.string().nullable(),
    }),
  ),
  project: z
    .object({
      roomType: z.string(),
      seatCount: z.number().int().nullable(),
      quantitiesText: z.string().nullable(),
      dimensions: z.string().nullable(),
      dimensionUnit: z.string().nullable(),
      materials: z.string().nullable(),
      siteLocation: z.string().nullable(),
      installationNeeded: z.string().nullable(),
    })
    .nullable(),
  service: z
    .object({
      equipmentType: z.string(),
      manufacturer: z.string().nullable(),
      model: z.string().nullable(),
      issue: z.string(),
      siteLocation: z.string().nullable(),
    })
    .nullable(),
  attachments: z.array(
    z.object({
      id: z.string().uuid(),
      purpose: z.string(),
      filename: z.string(),
      mimeType: z.string(),
      sizeBytes: z.number().int(),
      createdAt: z.string().datetime(),
    }),
  ),
  history: z.array(
    z.object({
      id: z.string().uuid(),
      previousStatus: statusEnum.nullable(),
      nextStatus: statusEnum,
      changedBy: z.string().uuid().nullable(),
      note: z.string().nullable(),
      createdAt: z.string().datetime(),
    }),
  ),
});
export class RfqDetailDto extends createZodDto(detailSchema) {}

export class RfqStatusResultDto extends createZodDto(z.object({ id: z.string().uuid(), status: statusEnum, version: z.number().int() })) {}

export class AttachmentUrlDto extends createZodDto(
  z.object({ url: z.string().url(), expiresAt: z.string().datetime(), filename: z.string() }),
) {}
