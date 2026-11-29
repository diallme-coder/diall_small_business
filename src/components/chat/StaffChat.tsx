"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Badge, Button, Select } from "@/components/ui";
import { CHAT_POLL_OPEN_MS, chatMessageProblem, MAX_CHAT_MESSAGE, UPLOAD_WINDOWS, uploadsAllowed } from "@/lib/chat-rules";
import { ChatMessages } from "./ChatMessages";
import { mergeMessages, postJson, requestJson, useChatFileUpload, usePolling, type ChatMessage, type ChatMode } from "./chat-client";

type Summary = {
  id: string;
  name: string;
  email: string;
  customerId: string | null;
  status: "OPEN" | "CLOSED";
  mode: ChatMode;
  waitingSince: string | null;
  unread: boolean;
  uploadsAllowedUntil: string | null;
  lastAt: string;
  preview: string;
};
type Detail = { id: string; status: "OPEN" | "CLOSED"; mode: ChatMode; joinedByMe: boolean; uploadsAllowedUntil: string | null; email: string; name: string; phone: string | null; customerId: string | null };

const when = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function minutesAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const MODE_BADGE: Record<ChatMode, { label: string; tone: "warning" | "info" | "neutral" }> = {
  WAITING: { label: "Waiting for staff", tone: "warning" },
  BOT: { label: "With assistant", tone: "neutral" },
  STAFF: { label: "Staff joined", tone: "info" },
};

function Conversation({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [minutes, setMinutes] = useState<number>(UPLOAD_WINDOWS[1].minutes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { upload, progress, error: uploadError } = useChatFileUpload(id);

  async function refresh() {
    const last = messages.at(-1)?.createdAt;
    const result = await requestJson<{ conversation: Detail; messages: ChatMessage[] }>(`/api/admin/chat/${id}${last ? `?after=${encodeURIComponent(last)}` : ""}`, { cache: "no-store" });
    if (!result.ok) return setError(result.error);
    setDetail(result.data.conversation);
    setMessages((m) => mergeMessages(m, result.data.messages));
  }
  usePolling(refresh, CHAT_POLL_OPEN_MS);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const result = await postJson(`/api/admin/chat/${id}`, body);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    await refresh();
    onChanged();
    return true;
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const problem = chatMessageProblem(draft);
    if (problem) return setError(problem);
    if (await act({ action: "message", body: draft })) setDraft("");
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }
  async function onFile(files: FileList | null) {
    const file = files?.[0];
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    const message = await upload(file);
    if (message) setMessages((m) => mergeMessages(m, [message]));
  }

  if (!detail) return <p className="p-6 text-ink-muted">{error ?? "Loading…"}</p>;
  const open = detail.status === "OPEN";
  const allowed = uploadsAllowed(detail.uploadsAllowedUntil);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="space-y-3 border-b border-line bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">{detail.name}</h2>
            <p className="text-sm text-ink-muted">
              {detail.email}
              {detail.phone ? ` · ${detail.phone}` : ""}
              {detail.customerId && (
                <>
                  {" · "}
                  <Link href={`/admin/customers/${detail.customerId}`} className="font-semibold text-navy underline">
                    Customer record
                  </Link>
                </>
              )}
            </p>
          </div>
          {open ? (
            <div className="flex flex-wrap gap-2">
              {detail.mode !== "STAFF" ? (
                <Button type="button" size="sm" disabled={busy} onClick={() => act({ action: "join" })}>
                  Join conversation
                </Button>
              ) : (
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: "handBack" })}>
                  Hand back to assistant
                </Button>
              )}
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => act({ action: "close" })}>
                Close chat
              </Button>
            </div>
          ) : (
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => act({ action: "reopen" })}>
              Reopen chat
            </Button>
          )}
        </div>
        {open && (
          <div className={`flex flex-wrap items-center gap-2 rounded-lg p-2 text-sm ${allowed ? "bg-green-50 text-green-900" : "bg-mist text-ink"}`}>
            {allowed ? (
              <>
                <span className="font-semibold">File sending is on until {when.format(new Date(detail.uploadsAllowedUntil!))}.</span>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: "stopUploads" })}>
                  Turn off
                </Button>
              </>
            ) : (
              <>
                <span className="font-semibold">Let this person send files for</span>
                <Select aria-label="How long" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-36!">
                  {UPLOAD_WINDOWS.map((w) => (
                    <option key={w.minutes} value={w.minutes}>
                      {w.label}
                    </option>
                  ))}
                </Select>
                <Button type="button" size="sm" disabled={busy} onClick={() => act({ action: "allowUploads", minutes })}>
                  Allow files
                </Button>
              </>
            )}
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-mist p-4">
        <ChatMessages messages={messages} mine="STAFF" labels={{ USER: detail.name, STAFF: "Staff", BOT: "Assistant" }} />
      </div>

      {open && detail.mode !== "STAFF" ? (
        <div className="space-y-2 border-t border-line bg-white p-3">
          {error && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          )}
          <p className="text-sm text-ink">
            {detail.mode === "WAITING" ? "This person asked for a team member. The assistant is holding the chat until you join." : "The assistant is answering this chat. Join to reply yourself."}
          </p>
          <Button type="button" disabled={busy} onClick={() => act({ action: "join" })}>
            Join conversation
          </Button>
        </div>
      ) : open ? (
        <form onSubmit={send} className="space-y-2 border-t border-line bg-white p-3">
          {(error || uploadError) && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error ?? uploadError}
            </p>
          )}
          {progress !== null && <p className="text-sm text-ink-muted">Sending file… {progress}%</p>}
          <div className="flex items-end gap-2">
            <input ref={fileInput} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => onFile(e.target.files)} tabIndex={-1} />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={progress !== null}
              className="grid size-11 flex-none place-items-center rounded-lg text-xl text-navy ring-1 ring-line hover:bg-navy-50"
              aria-label="Send a file"
              title="Send a file (PDF, JPG or PNG)"
            >
              📎
            </button>
            <label htmlFor="staff-draft" className="sr-only">
              Reply
            </label>
            <textarea
              id="staff-draft"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              rows={2}
              maxLength={MAX_CHAT_MESSAGE}
              placeholder="Type a reply. Enter sends, Shift+Enter adds a line."
              className="min-h-11 flex-1 resize-none rounded-lg border border-line px-3 py-2 focus:border-navy focus:outline-none"
            />
            <Button type="submit" disabled={busy || !draft.trim()}>
              Send
            </Button>
          </div>
        </form>
      ) : (
        <p className="border-t border-line bg-white p-3 text-sm text-ink-muted">{error ?? "This chat is closed. Reopen it to reply."}</p>
      )}
    </div>
  );
}

export function StaffChat() {
  const [status, setStatus] = useState<"OPEN" | "CLOSED">("OPEN");
  const [list, setList] = useState<Summary[] | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [waitingCount, setWaitingCount] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const result = await requestJson<{ conversations: Summary[]; openCount: number; waitingCount: number }>(`/api/admin/chat?status=${status}`, { cache: "no-store" });
    if (!result.ok) return setError(result.error);
    setError(null);
    setList(result.data.conversations);
    setOpenCount(result.data.openCount);
    setWaitingCount(result.data.waitingCount);
  }
  usePolling(refresh, 5000);

  const unread = list?.filter((c) => c.unread).length ?? 0;
  return (
    <div className="grid h-[calc(100dvh-12rem)] min-h-[32rem] overflow-hidden rounded-xl border border-line bg-white lg:grid-cols-[20rem_1fr]">
      <aside className={`flex min-h-0 flex-col border-line lg:border-r ${selected ? "hidden lg:flex" : "flex"}`}>
        <div className="flex gap-2 border-b border-line p-3">
          {(["OPEN", "CLOSED"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatus(s);
                setList(null);
              }}
              aria-pressed={status === s}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${status === s ? "bg-navy text-white" : "bg-mist text-ink"}`}
            >
              {s === "OPEN" ? `Open (${openCount})` : "Closed"}
            </button>
          ))}
          {status === "OPEN" && (waitingCount > 0 || unread > 0) && (
            <span className="ml-auto self-center">
              <Badge tone="warning">{waitingCount > 0 ? `${waitingCount} waiting` : `${unread} new`}</Badge>
            </span>
          )}
        </div>
        {error && <p className="p-3 text-sm text-red-700">{error}</p>}
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
          {list === null && <li className="p-4 text-ink-muted">Loading…</li>}
          {list?.length === 0 && <li className="p-4 text-ink-muted">{status === "OPEN" ? "No open chats. New ones appear here." : "No closed chats."}</li>}
          {list?.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setSelected(c.id)} className={`block w-full p-3 text-left hover:bg-navy-50 ${selected === c.id ? "bg-navy-50" : ""}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className={`truncate ${c.unread ? "font-bold text-ink" : "font-semibold text-ink"}`}>
                    {c.unread && <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-signal" />}
                    {c.name}
                    {c.unread && <span className="sr-only"> (new message)</span>}
                  </span>
                  <span className="flex-none text-xs text-ink-muted">{when.format(new Date(c.lastAt))}</span>
                </span>
                <span className="mt-0.5 block truncate text-sm text-ink-muted">{c.preview || "No messages yet"}</span>
                {c.status === "OPEN" && (
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone={MODE_BADGE[c.mode].tone}>{MODE_BADGE[c.mode].label}</Badge>
                    {c.waitingSince && <span className="font-semibold text-amber-800">for {minutesAgo(c.waitingSince)}</span>}
                  </span>
                )}
                {uploadsAllowed(c.uploadsAllowedUntil) && <span className="mt-1 inline-block text-xs font-semibold text-green-800">Files allowed</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={`min-h-0 flex-col ${selected ? "flex" : "hidden lg:flex"}`} aria-label="Conversation">
        {selected ? (
          <>
            <button type="button" onClick={() => setSelected(null)} className="border-b border-line p-2 text-left text-sm font-semibold text-navy lg:hidden">
              ← All chats
            </button>
            <Conversation key={selected} id={selected} onChanged={refresh} />
          </>
        ) : (
          <p className="m-auto p-6 text-ink-muted">Choose a chat on the left.</p>
        )}
      </section>
    </div>
  );
}
