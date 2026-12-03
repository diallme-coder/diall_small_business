"use client";

import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CHAT_POLL_IDLE_MS, CHAT_POLL_OPEN_MS, chatMessageProblem, MAX_CHAT_MESSAGE, uploadsAllowed } from "@/lib/chat-rules";
import { ACCEPTED_FILES_TEXT } from "@/lib/upload-rules";
import { ChatMessages } from "./ChatMessages";
import { mergeMessages, postJson, useChatFileUpload, usePolling, type ChatMessage, type ChatMode } from "./chat-client";

type State =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "signedOut" }
  | {
      kind: "ready";
      officeOpen: boolean;
      conversation: Conversation | null;
      unread: number;
    };

type Conversation = { id: string; status: "OPEN" | "CLOSED"; mode: ChatMode; uploadsAllowedUntil: string | null };

type ChatResponse = {
  enabled: boolean;
  officeOpen?: boolean;
  conversation?: Conversation | null;
  messages?: ChatMessage[];
  unread?: number;
};

function statusLine(conversation: Conversation | null, officeOpen: boolean): string {
  if (conversation?.status === "OPEN" && conversation.mode === "STAFF") return "You're chatting with our team.";
  if (conversation?.status === "OPEN" && conversation.mode === "WAITING") {
    return officeOpen ? "Waiting for a team member to join. The assistant can help meanwhile." : "We're closed now. A team member will join when we open.";
  }
  return officeOpen ? "Our assistant answers right away; our team is in the office." : "Our assistant answers now; our team replies when we open.";
}

/** The floating "Chat with us" button and panel. Signed-out visitors are asked to sign in. Rendered only while live chat is on. */
export function ChatWidget() {
  const { isLoaded, isSignedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const conversationIdRef = useRef<string | null>(null);
  const { upload, progress, error: uploadError } = useChatFileUpload();

  async function refresh(markRead: boolean) {
    const last = messages.at(-1)?.createdAt;
    const query = new URLSearchParams({ ...(last && conversationIdRef.current ? { after: last } : {}), ...(markRead ? { read: "1" } : {}) });
    const response = await fetch(`/api/chat?${query}`, { cache: "no-store" }).catch(() => null);
    if (!response) return;
    if (response.status === 401) return setState({ kind: "signedOut" });
    if (!response.ok) return;
    const data = (await response.json()) as ChatResponse;
    if (!data.enabled) return setState({ kind: "off" });
    const conversation = data.conversation ?? null;
    // A new chat (after the last one was closed) starts a fresh list.
    if (conversation?.id !== conversationIdRef.current) {
      conversationIdRef.current = conversation?.id ?? null;
      setMessages(data.messages ?? []);
    } else {
      setMessages((m) => mergeMessages(m, data.messages ?? []));
    }
    setState({ kind: "ready", officeOpen: data.officeOpen ?? false, conversation, unread: data.unread ?? 0 });
  }

  useEffect(() => {
    if (isLoaded && !isSignedIn) setState({ kind: "signedOut" });
  }, [isLoaded, isSignedIn]);

  // Poll only for signed-in visitors: fast while the panel is open, slowly for the unread badge.
  const active = isLoaded && isSignedIn === true && state.kind !== "off" && state.kind !== "signedOut";
  usePolling(() => refresh(open), active ? (open ? CHAT_POLL_OPEN_MS : CHAT_POLL_IDLE_MS) : null);

  useEffect(() => {
    if (open) textarea.current?.focus();
  }, [open]);

  async function post(payload: { body: string } | { option: string }) {
    setSending(true);
    setError(null);
    const result = await postJson<{ message: ChatMessage }>("/api/chat/messages", payload);
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    await refresh(true);
    return true;
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const problem = chatMessageProblem(draft);
    if (problem) return setError(problem);
    if (await post({ body: draft })) setDraft("");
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

  if (state.kind === "off") return null;
  const ready = state.kind === "ready" ? state : null;
  const conversation = ready?.conversation ?? null;
  const canUpload = conversation?.status === "OPEN" && uploadsAllowed(conversation.uploadsAllowedUntil);
  const unread = ready && !open ? ready.unread : 0;

  return (
    // On phones the button sits above the quick-action bar, which is fixed to the bottom edge.
    <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-3 print:hidden lg:bottom-4">
      {open && (
        <section
          aria-label="Chat with us"
          // The panel is stacked above the button, which on phones sits above the quick-action bar: 80px of
          // offset + 12px gap + a 48px button + 20px of breathing room. Anything taller runs off the top.
          className="flex h-[min(34rem,calc(100dvh-10rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-mist shadow-2xl lg:h-[min(34rem,calc(100dvh-6rem))]"
        >
          <header className="flex items-start justify-between gap-3 bg-navy px-4 py-3 text-white">
            <div>
              <h2 className="font-display text-lg font-extrabold">Chat with us</h2>
              {ready && (
                <p className="text-sm text-white/80">
                  <span aria-hidden className={`mr-1.5 inline-block size-2 rounded-full ${ready.officeOpen ? "bg-green-400" : "bg-amber-300"}`} />
                  {statusLine(conversation, ready.officeOpen)}
                </p>
              )}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-lg hover:bg-white/10" aria-label="Close chat">
              ✕
            </button>
          </header>

          {state.kind === "signedOut" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-ink">Sign in to chat with our team. Your messages are saved to your account.</p>
              <Link href="/sign-in" className="rounded-lg bg-navy px-5 py-2.5 font-semibold text-white">
                Sign in
              </Link>
              <Link href="/sign-up" className="text-sm font-semibold text-navy underline">
                Create an account
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <p className="mt-6 text-center text-ink-muted">Hi! Type your question. Our assistant answers right away, and can bring in a member of our team.</p>
                ) : (
                  <ChatMessages
                    messages={messages}
                    mine="USER"
                    labels={{ USER: "You", STAFF: "Our team", BOT: "Assistant" }}
                    onOption={conversation?.status === "OPEN" && conversation.mode !== "STAFF" ? (topic) => void post({ option: topic }) : undefined}
                    optionsDisabled={sending}
                  />
                )}
                {conversation?.status === "CLOSED" && <p className="mt-3 text-center text-xs text-ink-muted">This chat has ended. Send a message to start a new one.</p>}
              </div>
              <form onSubmit={send} className="space-y-2 border-t border-line bg-white p-3">
                {(error || uploadError) && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {error ?? uploadError}
                  </p>
                )}
                {progress !== null && <p className="text-sm text-ink-muted">Sending file… {progress}%</p>}
                <div className="flex items-end gap-2">
                  {canUpload && (
                    <>
                      <input ref={fileInput} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => onFile(e.target.files)} tabIndex={-1} />
                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        disabled={progress !== null}
                        className="grid size-11 flex-none place-items-center rounded-lg text-xl text-navy ring-1 ring-line hover:bg-navy-50"
                        aria-label={`Send a file (${ACCEPTED_FILES_TEXT})`}
                        title={`Send a file (${ACCEPTED_FILES_TEXT})`}
                      >
                        📎
                      </button>
                    </>
                  )}
                  <label htmlFor="chat-draft" className="sr-only">
                    Message
                  </label>
                  <textarea
                    ref={textarea}
                    id="chat-draft"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    rows={2}
                    maxLength={MAX_CHAT_MESSAGE}
                    placeholder="Type your message"
                    className="min-h-11 flex-1 resize-none rounded-lg border border-line px-3 py-2 text-[15px] focus:border-navy focus:outline-none"
                  />
                  <button type="submit" disabled={sending || !draft.trim()} className="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white disabled:opacity-50">
                    {sending ? "…" : "Send"}
                  </button>
                </div>
                <p className="text-[11px] text-ink-muted">
                  {canUpload ? `You can send files now (${ACCEPTED_FILES_TEXT}).` : "Need to send a document? Ask here and we can turn on file sending."} Never type SSN or bank numbers.
                </p>
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="relative flex min-h-12 items-center gap-2 rounded-full bg-navy px-5 font-semibold text-white shadow-xl hover:bg-navy-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <span aria-hidden>💬</span>
        {open ? "Close chat" : "Chat with us"}
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-6 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-white">
            {unread}
            <span className="sr-only"> new messages</span>
          </span>
        )}
      </button>
    </div>
  );
}
