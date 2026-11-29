"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { BUSINESS } from "@/lib/business";
import { topicLabel } from "@/lib/chat-bot";
import type { ChatMessage, ChatSenderKind } from "./chat-client";

const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: BUSINESS.timeZone });
const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Turns site paths the assistant mentions, like "(/book)", into links. Only our own paths, never other sites. */
function withLinks(text: string): ReactNode {
  const parts = text.split(/(\/(?:book|pricing|quote|track|dashboard\/documents)(?:\?number=[A-Z0-9]+)?)/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <Link key={i} href={part} className="font-semibold underline">
        {part}
      </Link>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

type Props = {
  messages: ChatMessage[];
  /** The sender shown on the right (the viewer's side). */
  mine: ChatSenderKind;
  labels: Record<"USER" | "STAFF" | "BOT", string>;
  /** When set, the assistant's latest buttons are shown and tapping one calls this. */
  onOption?: (topic: string) => void;
  optionsDisabled?: boolean;
};

export function ChatMessages({ messages, mine, labels, onOption, optionsDisabled }: Props) {
  const end = useRef<HTMLDivElement>(null);
  const count = messages.length;
  // Braces matter: newer Chrome returns a Promise from scrollIntoView, and React treats any value an
  // effect returns as its cleanup function, which crashed the page.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);
  // Buttons belong to the newest assistant message, and only until the user writes again.
  const lastUser = messages.findLastIndex((m) => m.sender === "USER");
  const lastBot = messages.findLastIndex((m) => m.sender === "BOT");
  const buttonsAt = onOption && lastBot > lastUser ? lastBot : -1;

  return (
    <div className="space-y-3" role="log" aria-live="polite" aria-relevant="additions">
      {messages.map((m, index) => {
        if (m.sender === "SYSTEM") {
          return (
            <p key={m.id} className="mx-auto max-w-[90%] rounded-lg bg-kraft-light px-3 py-2 text-center text-xs text-ink">
              {m.body}
            </p>
          );
        }
        const own = m.sender === mine;
        const bot = m.sender === "BOT";
        const bubble = own ? "rounded-br-sm bg-navy text-white" : bot ? "rounded-bl-sm bg-navy-50 text-ink ring-1 ring-navy/15" : "rounded-bl-sm bg-white text-ink ring-1 ring-line";
        return (
          <div key={m.id} className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${bubble}`}>
              {m.body && <p className="whitespace-pre-wrap break-words">{bot ? withLinks(m.body) : m.body}</p>}
              {m.file && (
                <a href={m.file.url} className={`flex items-center gap-2 font-semibold underline ${own ? "text-white" : "text-navy"}`}>
                  <span aria-hidden>📎</span>
                  <span className="break-all">{m.file.name}</span>
                  <span className="font-normal no-underline opacity-80">({kb(m.file.size)})</span>
                </a>
              )}
            </div>
            <span className="mt-0.5 px-1 text-[11px] text-ink-muted">
              {bot && <span aria-hidden>🤖 </span>}
              {labels[m.sender as "USER" | "STAFF" | "BOT"]} · {time.format(new Date(m.createdAt))}
            </span>
            {index === buttonsAt && m.options.length > 0 && (
              <div className="mt-2 flex max-w-[95%] flex-wrap gap-1.5" role="group" aria-label="Suggested topics">
                {m.options.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    disabled={optionsDisabled}
                    onClick={() => onOption?.(topic)}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 disabled:opacity-50 ${
                      topic === "human" ? "bg-signal text-white ring-signal hover:bg-signal-dark" : "bg-white text-navy ring-navy/30 hover:bg-navy-50"
                    }`}
                  >
                    {topicLabel(topic) ?? topic}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
