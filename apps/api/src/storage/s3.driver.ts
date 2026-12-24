import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Env } from "../config/env";
import type { ObjectHead, PresignedPut, StorageDriver, Visibility } from "./storage.driver";

/** Cloudflare R2 / any S3-compatible store. Bounded timeouts: no indefinite waits on the object store. */
export class S3StorageDriver implements StorageDriver {
  private readonly client: S3Client;

  constructor(private readonly env: Env) {
    this.client = new S3Client({
      region: env.S3_REGION || "auto",
      endpoint: env.S3_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
      maxAttempts: 3,
      requestHandler: { requestTimeout: 10_000, connectionTimeout: 5_000 },
    });
  }

  bucketFor(visibility: Visibility): string {
    return visibility === "PUBLIC" ? this.env.R2_BUCKET_PUBLIC : this.env.R2_BUCKET_PRIVATE;
  }

  async presignPut(a: { visibility: Visibility; key: string; contentType: string; sizeBytes: number; expiresInSeconds: number }): Promise<PresignedPut> {
    const command = new PutObjectCommand({
      Bucket: this.bucketFor(a.visibility),
      Key: a.key,
      ContentType: a.contentType,
      ContentLength: a.sizeBytes,
    });
    // Content-Type and Content-Length are signed so the client cannot upload a different type/size.
    const url = await getSignedUrl(this.client, command, {
      expiresIn: a.expiresInSeconds,
      signableHeaders: new Set(["content-type", "content-length"]),
    });
    return { url, method: "PUT", headers: { "Content-Type": a.contentType }, expiresAt: new Date(Date.now() + a.expiresInSeconds * 1000) };
  }

  async head(visibility: Visibility, key: string): Promise<ObjectHead | null> {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.bucketFor(visibility), Key: key }));
      return { sizeBytes: Number(r.ContentLength ?? 0), contentType: r.ContentType ?? null };
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async readHead(visibility: Visibility, key: string, bytes: number): Promise<Uint8Array | null> {
    try {
      const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucketFor(visibility), Key: key, Range: `bytes=0-${bytes - 1}` }));
      return r.Body ? await r.Body.transformToByteArray() : null;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  presignGet(a: { visibility: Visibility; key: string; expiresInSeconds: number; downloadFilename?: string }): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucketFor(a.visibility),
        Key: a.key,
        ...(a.downloadFilename ? { ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(a.downloadFilename)}` } : {}),
      }),
      { expiresIn: a.expiresInSeconds },
    );
  }

  async delete(visibility: Visibility, key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketFor(visibility), Key: key }));
  }

  publicUrl(key: string): string | null {
    return this.env.R2_PUBLIC_BASE_URL ? `${this.env.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}` : null;
  }
}

function isNotFound(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === "NotFound" || e?.name === "NoSuchKey" || e?.$metadata?.httpStatusCode === 404;
}
