/** Allowed upload types. Shared so the browser can pre-validate; the API re-validates and is authoritative. */
export type UploadKind = "image" | "document";

export const UPLOAD_TYPES = {
  "image/jpeg": { extensions: ["jpg", "jpeg"], kind: "image" },
  "image/png": { extensions: ["png"], kind: "image" },
  "image/webp": { extensions: ["webp"], kind: "image" },
  "application/pdf": { extensions: ["pdf"], kind: "document" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { extensions: ["xlsx"], kind: "document" },
  "application/vnd.ms-excel": { extensions: ["xls"], kind: "document" },
} as const satisfies Record<string, { extensions: readonly string[]; kind: UploadKind }>;

export type AllowedMime = keyof typeof UPLOAD_TYPES;

export function isAllowedMime(mime: string): mime is AllowedMime {
  return Object.prototype.hasOwnProperty.call(UPLOAD_TYPES, mime);
}

export function extensionOf(filename: string): string {
  const i = filename.lastIndexOf(".");
  return i < 0 ? "" : filename.slice(i + 1).toLowerCase();
}

/** True only when the extension is one of the extensions registered for the declared MIME type. */
export function extensionMatchesMime(filename: string, mime: string): boolean {
  if (!isAllowedMime(mime)) return false;
  return (UPLOAD_TYPES[mime].extensions as readonly string[]).includes(extensionOf(filename));
}

/** Strips path parts and control/unsafe characters; the result is for display only, never a storage key. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  // Control characters are exactly what is being stripped here.
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").replace(/\s+/g, " ").trim();
  return (cleaned || "file").slice(-150);
}

/** Verifies the leading bytes of an object really are the declared type (MIME spoofing defence). */
export function matchesMagicBytes(mime: string, head: Uint8Array): boolean {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => head[offset + i] === b);
  switch (mime) {
    case "image/jpeg":
      return startsWith([0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8);
    case "application/pdf":
      return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return startsWith([0x50, 0x4b, 0x03, 0x04]);
    case "application/vnd.ms-excel":
      return startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    default:
      return false;
  }
}

export const ACCEPT_ATTRIBUTE = ".pdf,.xlsx,.xls,.jpg,.jpeg,.png,.webp";
