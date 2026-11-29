// Image library rules shared by the browser and the server. Client-safe.

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type ImageType = keyof typeof IMAGE_TYPES;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGES_TEXT = "JPG, PNG or WebP, up to 10 MB";
export const MAX_TAGS = 15;

export function isImageType(type: string): type is ImageType {
  return Object.prototype.hasOwnProperty.call(IMAGE_TYPES, type);
}

/** True when the file's first 12 bytes match its declared type; the declared type alone is client-controlled. */
export function matchesImageSignature(type: ImageType, b: Uint8Array): boolean {
  const at = (offset: number, bytes: number[]) => b.length >= offset + bytes.length && bytes.every((v, i) => b[offset + i] === v);
  switch (type) {
    case "image/jpeg":
      return at(0, [0xff, 0xd8, 0xff]);
    case "image/png":
      return at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50]); // "RIFF" .... "WEBP"
  }
}

/** "Office, Tax  season,office" → ["office", "tax season"]: trimmed, lower-case, no duplicates. */
export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const tag = part.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, MAX_TAGS);
}

/** A starting title from a file name: "front_desk-2026.jpg" → "Front desk 2026". */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return base ? base[0]!.toUpperCase() + base.slice(1) : "Untitled image";
}

export function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
