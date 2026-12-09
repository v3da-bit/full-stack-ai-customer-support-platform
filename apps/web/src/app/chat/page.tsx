"use client";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { ArrowRight, BookOpen, Loader2, MessageSquare, Plus, Send, Sparkles } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage } from "../../components/workspace";
interface Message {
  id: string;
  sender: string;
  content: string;
  sources?: { title: string; score: number }[] | null;
}
interface Chat {
  id: string;
  title: string;
}
export default function ChatPage(): React.ReactElement {
  const { user } = useAuthStore();
  const [chats, setChats] = useState<Chat[]>([]);
  const [id, setId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const requestVersion = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);
  useEffect(() => {
    if (user) {
      void fetchApi<{ data: Chat[] }>("/chats")
        .then((r) => {
          setChats(r.data);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Could not load chats");
        });
    }
  }, [user]);
  async function select(next: string): Promise<void> {
    const version = ++requestVersion.current;
    setError("");
    setLoadingChat(!!next);
    setTicket("");
    setId(next);
    setMessages([]);
    if (!next) {
      return;
    }
    try {
      const r = await fetchApi<{ data: { messages: Message[]; ticketId: string | null } }>(
        `/chats/${next}`,
      );
      if (requestVersion.current === version) {
        setMessages(r.data.messages);
        setTicket(r.data.ticketId ?? "");
      }
    } catch (e) {
      if (requestVersion.current === version) {
        setError(e instanceof Error ? e.message : "Could not load chat");
      }
    } finally {
      if (requestVersion.current === version) {
        setLoadingChat(false);
      }
    }
  }
  async function send(e: React.SyntheticEvent): Promise<void> {
    e.preventDefault();
    if (!input.trim() || busy || loadingChat) {
      return;
    }
    const sentText = input.trim();
    setBusy(true);
    setError("");
    try {
      const r = await fetchApi<{
        data: { chatId: string; message: Message; ticket: { id: string } | null };
      }>("/chats/send", {
        method: "POST",
        body: JSON.stringify({ message: sentText, ...(id ? { chatId: id } : {}) }),
      });
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), sender: "CUSTOMER", content: sentText },
        r.data.message,
      ]);
      if (!id) {
        setChats((prev) => [{ id: r.data.chatId, title: sentText.slice(0, 80) }, ...prev]);
      }
      setId(r.data.chatId);
      setTicket(r.data.ticket?.id ?? "");
      setInput("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Message could not be sent");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Workspace
      title="Support chat"
      description="Helpful answers from your knowledge. A human touch when you need it."
      actions={
        <button
          className="btn"
          disabled={busy}
          onClick={() => {
            void select("");
          }}
        >
          <Plus size={16} />
          New conversation
        </button>
      }
    >
      <ErrorMessage error={error} />
      <div className="panel grid overflow-hidden xl:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 bg-slate-50/60 xl:border-b-0 xl:border-r dark:border-slate-700 dark:bg-slate-800/60">
          <div className="flex items-center gap-2 px-5 py-5">
            <MessageSquare size={16} className="text-slate-500 dark:text-slate-400" />
            <h2 className="text-xs font-semibold">Your conversations</h2>
          </div>
          <div className="px-4 pb-4 xl:hidden">
            <select
              aria-label="Conversation"
              value={id}
              disabled={busy}
              onChange={(e) => {
                void select(e.target.value);
              }}
            >
              <option value="">New conversation</option>
              {chats.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="hidden max-h-[600px] space-y-1 overflow-y-auto p-3 pt-0 xl:block">
            {!chats.length && (
              <p className="px-2 py-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Your conversations will appear here. Start with a question below.
              </p>
            )}
            {chats.map((c) => (
              <button
                key={c.id}
                disabled={busy}
                onClick={() => {
                  void select(c.id);
                }}
                className={`flex w-full items-center gap-2 rounded-lg p-3 text-left text-xs ${id === c.id ? "bg-white font-medium text-teal-800 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-teal-300 dark:ring-slate-700" : "text-slate-500 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-900"}`}
              >
                <MessageSquare size={14} className="shrink-0" />
                <span className="truncate">{c.title}</span>
              </button>
            ))}
          </div>
        </aside>
        <section className="flex min-w-0 flex-col">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <span className="icon-tile h-9 w-9 rounded-lg">
              <Sparkles size={18} />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Nexus assistant</h2>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Grounded in your workspace knowledge
              </p>
            </div>
            <span className="ml-auto hidden rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-medium text-teal-700 sm:block dark:bg-teal-950 dark:text-teal-300">
              AI assistance
            </span>
          </div>
          <div
            aria-live="polite"
            aria-busy={busy || loadingChat}
            className="flex h-[320px] flex-col gap-5 overflow-y-auto p-5 sm:h-[440px] sm:p-7"
          >
            {loadingChat ? (
              <div className="m-auto flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 size={18} className="animate-spin" />
                Loading conversation…
              </div>
            ) : !messages.length ? (
              <div className="m-auto max-w-md text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                  <Sparkles size={29} />
                </div>
                <h2 className="text-xl font-semibold tracking-tight">How can I help you today?</h2>
                <p className="mb-6 mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Ask about your organization’s documents, explore a topic, or connect with a
                  support agent.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {["Help me get started", "I need a human agent"].map((prompt) => (
                    <button
                      key={prompt}
                      className="btn text-xs"
                      onClick={() => {
                        setInput(prompt);
                        document.getElementById("chat-input")?.focus();
                      }}
                    >
                      {prompt}
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${m.sender === "CUSTOMER" ? "flex-row-reverse" : ""}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold ${m.sender === "CUSTOMER" ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" : "bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300"}`}
                  >
                    {m.sender === "CUSTOMER" ? user?.firstName[0] : <Sparkles size={14} />}
                  </span>
                  <article
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-6 ${m.sender === "CUSTOMER" ? "bg-teal-700 text-white" : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}
                  >
                    <p
                      className={`mb-1 text-[10px] font-medium ${m.sender === "CUSTOMER" ? "text-teal-100" : "text-slate-500 dark:text-slate-400"}`}
                    >
                      {m.sender === "CUSTOMER" ? "You" : "Nexus assistant"}
                    </p>
                    {m.sender === "CUSTOMER" ? (
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    ) : (
                      <div className="chat-message-content">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    )}
                    {m.sources?.map((source, i) => (
                      <div
                        className="mt-3 flex items-start gap-2 border-t border-slate-100 pt-2 text-[11px] leading-5 text-teal-700 dark:border-slate-800 dark:text-teal-300"
                        key={i}
                      >
                        <BookOpen size={13} className="mt-1 shrink-0" />
                        <span className="break-all">
                          {source.title} · {Math.round(source.score * 100)}% retrieval similarity
                        </span>
                      </div>
                    ))}
                  </article>
                </div>
              ))
            )}
            {busy && (
              <div
                role="status"
                className="flex items-center gap-2 text-xs text-teal-700 dark:text-teal-300"
              >
                <Loader2 size={15} className="animate-spin" />
                Looking through your knowledge base…
              </div>
            )}
            <div ref={bottom} />
          </div>
          {ticket && (
            <Link
              href={`/tickets?id=${ticket}`}
              className="mx-5 mb-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            >
              View the support ticket for this conversation <ArrowRight size={14} />
            </Link>
          )}
          <div className="border-t border-slate-100 p-4 sm:p-5 dark:border-slate-800">
            <form
              onSubmit={(e) => {
                void send(e);
              }}
              className="flex items-center gap-3"
            >
              <input
                id="chat-input"
                aria-label="Your message"
                placeholder="Ask a question or describe what you need…"
                required
                value={input}
                disabled={busy || loadingChat}
                onChange={(e) => {
                  setInput(e.target.value);
                }}
                maxLength={4000}
              />
              <button
                disabled={busy || loadingChat || !input.trim()}
                className="btn-primary"
                aria-label="Send"
              >
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
            <p className="mt-3 text-center text-[10px] text-slate-500 dark:text-slate-400">
              AI can make mistakes. Check the sources, or ask for a human.
            </p>
          </div>
        </section>
      </div>
    </Workspace>
  );
}
