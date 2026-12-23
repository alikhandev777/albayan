import { Inject, Injectable } from "@nestjs/common";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { mediaAssets, uploadIntents, type Database, type Transaction } from "@albayan/database";
import { UPLOAD_TYPES, extensionMatchesMime, extensionOf, isAllowedMime, matchesMagicBytes, sanitizeFilename } from "@albayan/validation";
import { DB } from "../database/database.module";
import { ENV, type Env } from "../config/env";
import { AppError, badRequest, notFound, unprocessable } from "../common/errors";
import { STORAGE, type StorageDriver, type Visibility } from "../storage/storage.driver";

const INTENT_TTL_SECONDS = 30 * 60;
const hashSecret = (s: string) => createHash("sha256").update(s).digest("hex");

export type UploadActor = { adminUserId: string | null };

export type AuthorizedUpload = {
  uploadId: string;
  uploadToken: string;
  upload: { url: string; method: "PUT"; headers: Record<string, string> };
  expiresAt: string;
  maxBytes: number;
};

export type FinalizedUpload = {
  uploadId: string;
  status: "FINALIZED" | "ATTACHED";
  filename: string;
  mimeType: string;
  sizeBytes: number;
  mediaId: string;
};

export type AttachableUpload = { uploadId: string; mediaId: string; sizeBytes: number; purpose: string };

@Injectable()
export class UploadsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  maxBytesFor(mime: string): number {
    if (!isAllowedMime(mime)) return 0;
    return UPLOAD_TYPES[mime].kind === "image" ? this.env.UPLOAD_MAX_IMAGE_BYTES : this.env.UPLOAD_MAX_DOCUMENT_BYTES;
  }

  /** Step 1 — validate the *intended* file and hand back a short-lived presigned PUT. Nothing is stored yet. */
  async authorize(
    input: { filename: string; mimeType: string; sizeBytes: number; purpose: string },
    visibility: Visibility,
    actor: UploadActor,
  ): Promise<AuthorizedUpload> {
    const filename = sanitizeFilename(input.filename);
    if (!isAllowedMime(input.mimeType) || !extensionMatchesMime(filename, input.mimeType)) {
      throw badRequest("INVALID_UPLOAD_TYPE", "This file type is not accepted. Upload a PDF, Excel sheet (xlsx/xls) or an image (jpg, png, webp).");
    }
    const maxBytes = this.maxBytesFor(input.mimeType);
    if (input.sizeBytes > maxBytes) {
      throw new AppError(413, "UPLOAD_TOO_LARGE", `This file is too large. The limit is ${Math.floor(maxBytes / 1024 / 1024)} MB.`, { maxBytes });
    }

    const now = new Date();
    const prefix = visibility === "PRIVATE" ? "rfq" : "media";
    // Server-generated key. The customer's file name is never part of the object key.
    const storageKey = `${prefix}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${extensionOf(filename)}`;
    const ownerSecret = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + INTENT_TTL_SECONDS * 1000);

    const [intent] = await this.db
      .insert(uploadIntents)
      .values({
        storageKey,
        purpose: input.purpose,
        declaredMimeType: input.mimeType,
        declaredSizeBytes: input.sizeBytes,
        declaredFilename: filename,
        visibility,
        ownerSecretHash: hashSecret(ownerSecret),
        adminUserId: actor.adminUserId,
        expiresAt,
      })
      .returning({ id: uploadIntents.id });
    if (!intent) throw new Error("upload intent was not created");

    const presigned = await this.storage.presignPut({
      visibility,
      key: storageKey,
      contentType: input.mimeType,
      sizeBytes: input.sizeBytes,
      expiresInSeconds: INTENT_TTL_SECONDS,
    });
    return {
      uploadId: intent.id,
      uploadToken: ownerSecret,
      upload: { url: presigned.url, method: "PUT", headers: presigned.headers },
      expiresAt: expiresAt.toISOString(),
      maxBytes,
    };
  }

  private assertOwner(intent: { ownerSecretHash: string; adminUserId: string | null }, secret: string, actor: UploadActor): void {
    const a = Buffer.from(hashSecret(secret));
    const b = Buffer.from(intent.ownerSecretHash);
    const secretOk = a.length === b.length && timingSafeEqual(a, b);
    const actorOk = intent.adminUserId === null || intent.adminUserId === actor.adminUserId;
    // Same response for "wrong secret" and "unknown id": do not reveal which upload ids exist.
    if (!secretOk || !actorOk) throw notFound("Upload not found.", "UPLOAD_NOT_FOUND");
  }

  /** Step 2 — after the browser PUT to storage, verify the object really is what was declared, then record it. */
  async finalize(uploadId: string, secret: string, actor: UploadActor): Promise<FinalizedUpload> {
    const [intent] = await this.db.select().from(uploadIntents).where(eq(uploadIntents.id, uploadId)).limit(1);
    if (!intent) throw notFound("Upload not found.", "UPLOAD_NOT_FOUND");
    this.assertOwner(intent, secret, actor);

    if (intent.status === "FINALIZED" || intent.status === "ATTACHED") return this.describeFinalized(intent.id, intent.status);
    if (intent.status === "EXPIRED" || intent.expiresAt < new Date()) {
      await this.db.update(uploadIntents).set({ status: "EXPIRED" }).where(and(eq(uploadIntents.id, intent.id), eq(uploadIntents.status, "PENDING")));
      throw new AppError(410, "UPLOAD_EXPIRED", "This upload has expired. Please upload the file again.");
    }

    // Storage verification happens outside any DB transaction (network I/O).
    const head = await this.storage.head(intent.visibility, intent.storageKey);
    if (!head) throw unprocessable("UPLOAD_NOT_UPLOADED", "The file was not received by storage. Please upload it again.");
    if (head.sizeBytes !== intent.declaredSizeBytes) {
      await this.discard(intent.id, intent.visibility, intent.storageKey);
      throw unprocessable("UPLOAD_TOO_LARGE", "The uploaded file size does not match what was declared.");
    }
    const contentType = head.contentType?.split(";")[0]?.trim().toLowerCase() ?? null;
    if (contentType && contentType !== intent.declaredMimeType) {
      await this.discard(intent.id, intent.visibility, intent.storageKey);
      throw badRequest("INVALID_UPLOAD_TYPE", "The uploaded file type does not match what was declared.");
    }
    const bytes = await this.storage.readHead(intent.visibility, intent.storageKey, 16);
    if (!bytes || !matchesMagicBytes(intent.declaredMimeType, bytes)) {
      await this.discard(intent.id, intent.visibility, intent.storageKey);
      throw badRequest("INVALID_UPLOAD_TYPE", "The file content does not match its type.");
    }

    return this.db.transaction(async (tx) => {
      // Compare-and-swap: only one concurrent finalize wins; the other replays the result.
      const claimed = await tx
        .update(uploadIntents)
        .set({ status: "FINALIZED", finalizedAt: new Date() })
        .where(and(eq(uploadIntents.id, intent.id), eq(uploadIntents.status, "PENDING")))
        .returning({ id: uploadIntents.id });
      if (claimed.length === 0) {
        const [current] = await tx.select({ status: uploadIntents.status }).from(uploadIntents).where(eq(uploadIntents.id, intent.id));
        if (current?.status === "FINALIZED" || current?.status === "ATTACHED") return this.describeFinalized(intent.id, current.status, tx);
        throw new AppError(410, "UPLOAD_EXPIRED", "This upload is no longer available.");
      }
      const [media] = await tx
        .insert(mediaAssets)
        .values({
          storageKey: intent.storageKey,
          bucket: this.storage.bucketFor(intent.visibility),
          visibility: intent.visibility,
          mimeType: intent.declaredMimeType,
          sizeBytes: intent.declaredSizeBytes,
          originalFilename: intent.declaredFilename,
          createdBy: intent.adminUserId,
        })
        .returning({ id: mediaAssets.id });
      if (!media) throw new Error("media asset was not created");
      await tx.update(uploadIntents).set({ mediaAssetId: media.id }).where(eq(uploadIntents.id, intent.id));
      return {
        uploadId: intent.id,
        status: "FINALIZED" as const,
        filename: intent.declaredFilename,
        mimeType: intent.declaredMimeType,
        sizeBytes: intent.declaredSizeBytes,
        mediaId: media.id,
      };
    });
  }

  private async describeFinalized(uploadId: string, status: "FINALIZED" | "ATTACHED", exec: Database | Transaction = this.db): Promise<FinalizedUpload> {
    const [row] = await exec
      .select({
        mediaId: mediaAssets.id,
        filename: mediaAssets.originalFilename,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
      })
      .from(uploadIntents)
      .innerJoin(mediaAssets, eq(mediaAssets.id, uploadIntents.mediaAssetId))
      .where(eq(uploadIntents.id, uploadId));
    if (!row) throw notFound("Upload not found.", "UPLOAD_NOT_FOUND");
    return { uploadId, status, ...row };
  }

  private async discard(intentId: string, visibility: Visibility, key: string): Promise<void> {
    await this.db.update(uploadIntents).set({ status: "EXPIRED" }).where(eq(uploadIntents.id, intentId));
    await this.storage.delete(visibility, key).catch(() => undefined);
  }

  /**
   * Called INSIDE the RFQ transaction. Locks the referenced intents, proves ownership, and flips them to ATTACHED so
   * a finalized file can be linked to exactly one RFQ (two racing submissions cannot both claim it).
   */
  async claimForRfq(tx: Transaction, uploads: Array<{ uploadId: string; uploadToken: string }>): Promise<AttachableUpload[]> {
    if (uploads.length === 0) return [];
    const ids = uploads.map((u) => u.uploadId);
    if (new Set(ids).size !== ids.length) throw unprocessable("RFQ_INVALID_ATTACHMENT", "The same file was attached more than once.");

    const rows = await tx.select().from(uploadIntents).where(inArray(uploadIntents.id, ids)).for("update");
    const byId = new Map(rows.map((r) => [r.id, r]));
    const out: AttachableUpload[] = [];
    for (const u of uploads) {
      const intent = byId.get(u.uploadId);
      const bad = (message: string) => unprocessable("RFQ_INVALID_ATTACHMENT", message, { uploadId: u.uploadId });
      if (!intent) throw bad("An attached file could not be found. Please upload it again.");
      try {
        this.assertOwner(intent, u.uploadToken, { adminUserId: null });
      } catch {
        throw bad("An attached file could not be found. Please upload it again.");
      }
      if (intent.visibility !== "PRIVATE") throw bad("An attached file is not valid for a quotation request.");
      if (intent.status === "ATTACHED") throw bad("An attached file is already part of another request.");
      if (intent.status !== "FINALIZED" || !intent.mediaAssetId) throw bad("An attached file has not finished uploading.");
      out.push({ uploadId: intent.id, mediaId: intent.mediaAssetId, sizeBytes: intent.declaredSizeBytes, purpose: intent.purpose });
    }
    await tx.update(uploadIntents).set({ status: "ATTACHED" }).where(inArray(uploadIntents.id, ids));
    return out;
  }

  /** Scheduled cleanup: expire stale intents and remove their orphaned objects. */
  async cleanupExpired(): Promise<number> {
    const stale = await this.db
      .select({ id: uploadIntents.id, key: uploadIntents.storageKey, visibility: uploadIntents.visibility })
      .from(uploadIntents)
      .where(and(eq(uploadIntents.status, "PENDING"), lt(uploadIntents.expiresAt, new Date())))
      .limit(200);
    for (const s of stale) {
      await this.storage.delete(s.visibility, s.key).catch(() => undefined);
      await this.db.update(uploadIntents).set({ status: "EXPIRED" }).where(eq(uploadIntents.id, s.id));
    }
    return stale.length;
  }
}
