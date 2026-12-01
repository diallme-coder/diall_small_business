// Which files customers may upload. Client-safe, so the browser and the server apply the same rules.

export const ALLOWED_UPLOAD_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;
export type AllowedUploadType = keyof typeof ALLOWED_UPLOAD_TYPES;

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function isAllowedUploadType(type: string): type is AllowedUploadType {
  return Object.prototype.hasOwnProperty.call(ALLOWED_UPLOAD_TYPES, type);
}

function joinWithOr(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** "PDF, JPG or PNG, up to 15 MB" */
export const ACCEPTED_FILES_TEXT = `${joinWithOr(Object.values(ALLOWED_UPLOAD_TYPES).map((ext) => ext.toUpperCase()))}, up to ${
  MAX_UPLOAD_BYTES / (1024 * 1024)
} MB`;

/** First bytes every genuine file of the type starts with. The declared content type alone is client-controlled. */
export const MAGIC_BYTES: Record<AllowedUploadType, readonly number[]> = {
  "application/pdf": [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

/** True when `prefix` (the file's first bytes) starts with the signature of `type`. */
export function matchesMagicBytes(type: AllowedUploadType, prefix: Uint8Array): boolean {
  const signature = MAGIC_BYTES[type];
  return prefix.length >= signature.length && signature.every((byte, i) => prefix[i] === byte);
}
