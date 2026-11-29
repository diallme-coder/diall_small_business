"use client";

import { useEffect, useRef } from "react";
import { BUSINESS } from "@/lib/business";
import type { ChatMessage, ChatSenderKind } from "./chat-client";

const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: BUSINESS.timeZone });
const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** The message list. `mine` is the sender shown on the right (the viewer's side). */
export function ChatMessages({ messages, mine, labels }: { messages: ChatMessage[]; mine: ChatSenderKind; labels: Record<"USER" | "STAFF", string> }) {
  // `labels` names each side; the viewer's own side is labelled too (e.g. "You" or "Staff").
  const end = useRef<HTMLDivElement>(null);
  const count = messages.length;
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [count]);

  return (
    <div className="space-y-3" role="log" aria-live="polite" aria-relevant="additions">
      {messages.map((m) => {
        if (m.sender === "SYSTEM") {
          return (
            <p key={m.id} className="mx-auto max-w-[90%] rounded-lg bg-kraft-light px-3 py-2 text-center text-xs text-ink">
              {m.body}
            </p>
          );
        }
        const own = m.sender === mine;
        return (
          <div key={m.id} className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${own ? "rounded-br-sm bg-navy text-white" : "rounded-bl-sm bg-white text-ink ring-1 ring-line"}`}>
              {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
              {m.file && (
                <a href={m.file.url} className={`flex items-center gap-2 font-semibold underline ${own ? "text-white" : "text-navy"}`}>
                  <span aria-hidden>📎</span>
                  <span className="break-all">{m.file.name}</span>
                  <span className="font-normal no-underline opacity-80">({kb(m.file.size)})</span>
                </a>
              )}
            </div>
            <span className="mt-0.5 px-1 text-[11px] text-ink-muted">
              {labels[m.sender]} · {time.format(new Date(m.createdAt))}
            </span>
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
