// The homepage video: which files may be uploaded and how they are recognised. Pure and client-safe, so the
// browser and the server apply the same rules.

export const SITE_VIDEO_TYPES = {
  "video/mp4": "mp4",
  "video/webm": "webm",
} as const;
export type SiteVideoType = keyof typeof SITE_VIDEO_TYPES;

export const MAX_SITE_VIDEO_BYTES = 50 * 1024 * 1024;

export function isSiteVideoType(type: string): type is SiteVideoType {
  return Object.prototype.hasOwnProperty.call(SITE_VIDEO_TYPES, type);
}

/** Every stored homepage video lives under this prefix, with a random UUID name and a known extension. */
export const SITE_VIDEO_KEY_PATTERN = /^appearance\/video\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|webm)$/;

export function isSiteVideoKey(key: string): boolean {
  return SITE_VIDEO_KEY_PATTERN.test(key);
}

/** The content type for a stored key. Only called on keys that pass isSiteVideoKey. */
export function siteVideoContentType(key: string): SiteVideoType {
  return key.endsWith(".webm") ? "video/webm" : "video/mp4";
}

/**
 * True when the first bytes of the file match its type. WebM starts with the EBML header at byte 0.
 * MP4 has an `ftyp` box at byte 4. The declared content type alone is client-controlled, so this check is required.
 */
export function matchesSiteVideoSignature(type: SiteVideoType, prefix: Uint8Array): boolean {
  if (type === "video/webm") {
    return startsWith(prefix, 0, [0x1a, 0x45, 0xdf, 0xa3]);
  }
  return startsWith(prefix, 4, [0x66, 0x74, 0x79, 0x70]);
}

function startsWith(bytes: Uint8Array, offset: number, signature: readonly number[]): boolean {
  return bytes.length >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte);
}
