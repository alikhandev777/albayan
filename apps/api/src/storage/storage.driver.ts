export type Visibility = "PUBLIC" | "PRIVATE";

export type PresignedPut = { url: string; method: "PUT"; headers: Record<string, string>; expiresAt: Date };

export type ObjectHead = { sizeBytes: number; contentType: string | null };

/** Object-storage port. Keys are generated server-side; signed URLs are never persisted. */
export interface StorageDriver {
  bucketFor(visibility: Visibility): string;
  presignPut(args: { visibility: Visibility; key: string; contentType: string; sizeBytes: number; expiresInSeconds: number }): Promise<PresignedPut>;
  head(visibility: Visibility, key: string): Promise<ObjectHead | null>;
  /** First `bytes` bytes of the object, for magic-number verification. */
  readHead(visibility: Visibility, key: string, bytes: number): Promise<Uint8Array | null>;
  presignGet(args: { visibility: Visibility; key: string; expiresInSeconds: number; downloadFilename?: string }): Promise<string>;
  delete(visibility: Visibility, key: string): Promise<void>;
  /** Public delivery URL for PUBLIC objects (CDN base + key). */
  publicUrl(key: string): string | null;
}

export const STORAGE = Symbol("STORAGE");
