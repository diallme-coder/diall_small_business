import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "./env";
import { contentDispositionName } from "./file-names";
import type { AllowedUploadType } from "./upload-rules";

// Cloudflare R2 through its S3-compatible API. The bucket must be private (no public access).
export { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, isAllowedUploadType, type AllowedUploadType } from "./upload-rules";

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const DOWNLOAD_URL_TTL_SECONDS = 60;

let client: S3Client | null = null;
function r2(): S3Client {
  if (client) return client;
  const e = env("r2");
  client = new S3Client({
    region: "auto",
    endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
  });
  return client;
}
const bucket = () => env("r2").R2_BUCKET;

/** Presigned PUT bound to exact content type and length, valid for 5 minutes. */
export function presignUpload(key: string, contentType: AllowedUploadType, sizeBytes: number): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: bucket(),
    Key: key,
    ContentType: contentType,
    ContentLength: sizeBytes,
  });
  return getSignedUrl(r2(), command, { expiresIn: UPLOAD_URL_TTL_SECONDS });
}

/** Presigned GET that forces download with the original file name, valid for 60 seconds. */
export function presignDownload(key: string, fileName: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    ResponseContentDisposition: `attachment; filename="${contentDispositionName(fileName)}"`,
  });
  return getSignedUrl(r2(), command, { expiresIn: DOWNLOAD_URL_TTL_SECONDS });
}

/** Size and type of an uploaded object, or null if it doesn't exist. */
export async function headObject(key: string): Promise<{ sizeBytes: number; contentType: string } | null> {
  try {
    const head = await r2().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { sizeBytes: Number(head.ContentLength ?? 0), contentType: head.ContentType ?? "" };
  } catch {
    return null;
  }
}

/** First `bytes` bytes of an object (to check its file signature without downloading it), or null if it can't be read. */
export async function readObjectPrefix(key: string, bytes = 8): Promise<Uint8Array | null> {
  try {
    const res = await r2().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: `bytes=0-${bytes - 1}` }));
    return (await res.Body?.transformToByteArray()) ?? null;
  } catch {
    return null;
  }
}

export async function deleteObject(key: string): Promise<void> {
  await r2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
