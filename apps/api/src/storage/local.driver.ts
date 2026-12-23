import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile, open } from "node:fs/promises";
import path from "node:path";
import type { ObjectHead, PresignedPut, StorageDriver, Visibility } from "./storage.driver";

type Stored = { body: Buffer; contentType: string };

/**
 * Development / test driver. Mirrors the S3 contract (signed, expiring URLs) so the upload lifecycle is exercised
 * identically. `memory` keeps objects in process; `disk` persists them under `rootDir`. Never used in production
 * (env validation requires STORAGE_DRIVER=s3 there).
 */
export class LocalStorageDriver implements StorageDriver {
  private readonly mem = new Map<string, Stored>();
  private readonly secret = randomBytes(32);

  constructor(
    private readonly opts: { apiUrl: string; mode: "memory" | "disk"; rootDir?: string },
  ) {}

  bucketFor(visibility: Visibility): string {
    return visibility === "PUBLIC" ? "local-public" : "local-private";
  }

  private id(visibility: Visibility, key: string) {
    return `${visibility}/${key}`;
  }

  sign(method: "PUT" | "GET", visibility: Visibility, key: string, exp: number): string {
    return createHmac("sha256", this.secret).update(`${method}:${visibility}:${key}:${exp}`).digest("base64url");
  }

  verify(method: "PUT" | "GET", visibility: Visibility, key: string, exp: number, sig: string): boolean {
    if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
    const expected = Buffer.from(this.sign(method, visibility, key, exp));
    const given = Buffer.from(sig);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  private url(method: "PUT" | "GET", visibility: Visibility, key: string, expiresInSeconds: number): { url: string; expiresAt: Date } {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = this.sign(method, visibility, key, exp);
    const q = new URLSearchParams({ exp: String(exp), sig });
    return {
      url: `${this.opts.apiUrl.replace(/\/$/, "")}/api/v1/dev-storage/${visibility.toLowerCase()}/${key}?${q.toString()}`,
      expiresAt: new Date(exp * 1000),
    };
  }

  async presignPut(a: { visibility: Visibility; key: string; contentType: string; sizeBytes: number; expiresInSeconds: number }): Promise<PresignedPut> {
    const { url, expiresAt } = this.url("PUT", a.visibility, a.key, a.expiresInSeconds);
    return { url, method: "PUT", headers: { "Content-Type": a.contentType }, expiresAt };
  }

  async put(visibility: Visibility, key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.opts.mode === "memory") {
      this.mem.set(this.id(visibility, key), { body, contentType });
      return;
    }
    const file = this.filePath(visibility, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
    await writeFile(`${file}.meta`, contentType);
  }

  async get(visibility: Visibility, key: string): Promise<Stored | null> {
    if (this.opts.mode === "memory") return this.mem.get(this.id(visibility, key)) ?? null;
    try {
      const file = this.filePath(visibility, key);
      return { body: await readFile(file), contentType: await readFile(`${file}.meta`, "utf8") };
    } catch {
      return null;
    }
  }

  private filePath(visibility: Visibility, key: string): string {
    const root = path.resolve(this.opts.rootDir ?? ".storage");
    const full = path.resolve(root, visibility.toLowerCase(), key);
    if (!full.startsWith(root + path.sep)) throw new Error("invalid storage key");
    return full;
  }

  async head(visibility: Visibility, key: string): Promise<ObjectHead | null> {
    if (this.opts.mode === "memory") {
      const o = this.mem.get(this.id(visibility, key));
      return o ? { sizeBytes: o.body.length, contentType: o.contentType } : null;
    }
    try {
      const file = this.filePath(visibility, key);
      const s = await stat(file);
      return { sizeBytes: s.size, contentType: await readFile(`${file}.meta`, "utf8").catch(() => null) };
    } catch {
      return null;
    }
  }

  async readHead(visibility: Visibility, key: string, bytes: number): Promise<Uint8Array | null> {
    if (this.opts.mode === "memory") {
      const o = this.mem.get(this.id(visibility, key));
      return o ? new Uint8Array(o.body.subarray(0, bytes)) : null;
    }
    try {
      const fh = await open(this.filePath(visibility, key), "r");
      try {
        const buf = Buffer.alloc(bytes);
        const { bytesRead } = await fh.read(buf, 0, bytes, 0);
        return new Uint8Array(buf.subarray(0, bytesRead));
      } finally {
        await fh.close();
      }
    } catch {
      return null;
    }
  }

  async presignGet(a: { visibility: Visibility; key: string; expiresInSeconds: number }): Promise<string> {
    return this.url("GET", a.visibility, a.key, a.expiresInSeconds).url;
  }

  async delete(visibility: Visibility, key: string): Promise<void> {
    if (this.opts.mode === "memory") {
      this.mem.delete(this.id(visibility, key));
      return;
    }
    const file = this.filePath(visibility, key);
    await rm(file, { force: true });
    await rm(`${file}.meta`, { force: true });
  }

  publicUrl(key: string): string | null {
    return `${this.opts.apiUrl.replace(/\/$/, "")}/api/v1/dev-storage/public/${key}?public=1`;
  }
}
