"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { postJson, requestJson } from "@/lib/fetch-json";


// Browser helpers shared by the user widget and the staff inbox.

export type ChatSenderKind = "USER" | "STAFF" | "SYSTEM" | "BOT";
export type ChatMode = "BOT" | "WAITING" | "STAFF";
export type ChatMessage = {
  id: string;
  sender: ChatSenderKind;
  body: string | null;
  file: { name: string; type: string; size: number; url: string } | null;
  options: string[];
  createdAt: string;
};

/** Keeps messages unique by id and in time order. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Runs `tick` now, then every `ms` while the tab is visible, and right away when it becomes visible again. */
export function usePolling(tick: () => Promise<void> | void, ms: number | null) {
  const saved = useRef(tick);
  saved.current = tick;
  useEffect(() => {
    if (ms === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let first = true;
    const run = async () => {
      if (stopped) return;
      // The first load always runs; later ones wait while the tab is in the background.
      if (first || document.visibilityState === "visible") await saved.current();
      first = false;
      if (!stopped) timer = setTimeout(run, ms);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void run();
      }
    };
    void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ms]);
}

function putFile(url: string, file: File, onProgress: (p: number) => void): Promise<string | null> {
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

/** Uploads one chat file: ask for a link, send the file, have the server check it. */
export function useChatFileUpload(conversationId?: string) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = useCallback(
    async (file: File): Promise<ChatMessage | null> => {
      setError(null);
      setProgress(0);
      try {
        const issued = await postJson<{ messageId: string; uploadUrl: string }>("/api/chat/files/upload-url", {
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
          ...(conversationId ? { conversationId } : {}),
        });
        if (!issued.ok) return (setError(issued.error), null);
        const putError = await putFile(issued.data.uploadUrl, file, setProgress);
        if (putError) return (setError(putError), null);
        const confirmed = await postJson<{ message: ChatMessage }>(`/api/chat/files/${issued.data.messageId}/confirm`, {});
        if (!confirmed.ok) return (setError(confirmed.error), null);
        return confirmed.data.message;
      } finally {
        setProgress(null);
      }
    },
    [conversationId],
  );
  return { upload, progress, error, clearError: () => setError(null) };
}

export { postJson, requestJson };

