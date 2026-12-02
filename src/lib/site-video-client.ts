// Browser-side upload of the homepage video: asks the server for a one-time link, sends the file straight to
// private storage, then has the server check it. Client-safe; the server re-checks everything.
import { postJson } from "./fetch-json";
import { isSiteVideoType, MAX_SITE_VIDEO_BYTES } from "./site-video";

export const SITE_VIDEO_ACCEPT = "video/mp4,video/webm";

export type SiteVideoUploadResult = { key: string } | { error: string };

export async function uploadSiteVideo(file: File, onProgress: (percent: number) => void): Promise<SiteVideoUploadResult> {
  if (!isSiteVideoType(file.type)) return { error: "Only MP4 or WebM videos are accepted." };
  if (file.size > MAX_SITE_VIDEO_BYTES) return { error: "Videos can be up to 50 MB." };

  const issued = await postJson<{ key: string; uploadUrl: string }>("/api/appearance/video/upload-url", {
    contentType: file.type,
    sizeBytes: file.size,
  });
  if (!issued.ok) return { error: issued.error };

  const sent = await putFile(issued.data.uploadUrl, file, onProgress);
  if (sent) return { error: sent };

  const checked = await postJson<{ key: string }>("/api/appearance/video/confirm", { key: issued.data.key });
  if (!checked.ok) return { error: checked.error };
  return { key: checked.data.key };
}

function putFile(url: string, file: File, onProgress: (percent: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : "The upload was rejected. Please try again.");
    xhr.onerror = () => resolve("Network problem during upload. Please try again.");
    xhr.send(file);
  });
}
