import "server-only";
import { BlobNotFoundError, del, get, head, issueSignedToken, presignUrl, put } from "@vercel/blob";
import type { AllowedUploadType } from "./upload-rules";
import type { ImageType } from "./image-rules";
import type { SiteVideoType } from "./site-video";

// Tax documents and library images live in a PRIVATE Vercel Blob store. On Vercel the SDK signs in with the project's
// short-lived OIDC token and BLOB_STORE_ID, both added when the store is connected; no keys to manage.
export { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, isAllowedUploadType, type AllowedUploadType } from "./upload-rules";

const UPLOAD_URL_TTL_MS = 5 * 60 * 1000;

/**
 * Browser upload URL for exactly one pathname, valid for 5 minutes, limited to one content type and at most
 * `sizeBytes`. Never overwrites: the key is a fresh UUID, and a replayed URL cannot replace a checked file.
 */
export async function presignUpload(key: string, contentType: AllowedUploadType | ImageType | SiteVideoType, sizeBytes: number): Promise<string> {
  const validUntil = Date.now() + UPLOAD_URL_TTL_MS;
  const limits = { allowedContentTypes: [contentType], maximumSizeInBytes: sizeBytes };
  const token = await issueSignedToken({ pathname: key, operations: ["put"], validUntil, ...limits });
  const { presignedUrl } = await presignUrl(token, {
    operation: "put",
    pathname: key,
    access: "private",
    validUntil,
    addRandomSuffix: false,
    allowOverwrite: false,
    ...limits,
  });
  return presignedUrl;
}

/** Size and type of an uploaded file, or null if it doesn't exist. */
export async function headObject(key: string): Promise<{ sizeBytes: number; contentType: string } | null> {
  try {
    const blob = await head(key);
    return { sizeBytes: blob.size, contentType: blob.contentType };
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
}

/** First `bytes` bytes of a file (to check its signature without reading all of it), or null if it can't be read. */
export async function readObjectPrefix(key: string, bytes = 8): Promise<Uint8Array | null> {
  const result = await get(key, { access: "private", useCache: false }).catch(() => null);
  if (!result || result.statusCode !== 200 || !result.stream) return null;

  const reader = result.stream.getReader();
  const prefix = new Uint8Array(bytes);
  let filled = 0;
  try {
    while (filled < bytes) {
      const { done, value } = await reader.read();
      if (done) break;
      const take = Math.min(value.length, bytes - filled);
      prefix.set(value.subarray(0, take), filled);
      filled += take;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return prefix.subarray(0, filled);
}

/** The file's bytes as a stream, or null if it doesn't exist. Callers must check access first. */
export async function openObject(key: string): Promise<ReadableStream<Uint8Array> | null> {
  const result = await get(key, { access: "private" });
  return result?.statusCode === 200 ? result.stream : null;
}

export async function deleteObject(key: string): Promise<void> {
  await del(key);
}

/** The whole file as bytes (for files the server works on, such as PDF form templates), or null. */
export async function readObjectBytes(key: string, maxBytes = 25 * 1024 * 1024): Promise<Uint8Array | null> {
  const result = await get(key, { access: "private", useCache: false }).catch(() => null);
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = result.stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

/** Saves a file the server made (a filled PDF) under a new key. Never overwrites. */
export async function putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  await put(key, Buffer.from(bytes), { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false });
}
