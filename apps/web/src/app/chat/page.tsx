"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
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
    setError("");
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
      setMessages(r.data.messages);
      setTicket(r.data.ticketId ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load chat");
    }
  }
  async function send(e: React.SyntheticEvent): Promise<void> {
    e.preventDefault();
    if (!input.trim() || busy) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetchApi<{
        data: { chatId: string; message: Message; ticket: { id: string } | null };
      }>("/chats/send", {
        method: "POST",
        body: JSON.stringify({ message: input, ...(id ? { chatId: id } : {}) }),
      });
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), sender: "CUSTOMER", content: input },
        r.data.message,
      ]);
      if (!id) {
        setChats((prev) => [{ id: r.data.chatId, title: input.slice(0, 80) }, ...prev]);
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
    <Workspace title="Support chat">
      <ErrorMessage error={error} />
      <select
        aria-label="Conversation"
        disabled={busy}
        value={id}
        onChange={(e) => {
          void select(e.target.value);
        }}
        className="w-full rounded bg-slate-800 p-3"
      >
        <option value="">New conversation</option>
        {chats.map((chat) => (
          <option key={chat.id} value={chat.id}>
            {chat.title}
          </option>
        ))}
      </select>
      <div aria-live="polite" className="space-y-4">
        {!messages.length && (
          <p>Ask a question about your uploaded documents, or ask for a human agent.</p>
        )}
        {messages.map((m) => (
          <article
            key={m.id}
            className={`rounded border border-slate-700 p-4 ${m.sender === "CUSTOMER" ? "bg-slate-800" : "bg-indigo-950"}`}
          >
            <p className="mb-2 text-xs text-slate-400">
              {m.sender === "CUSTOMER" ? "You" : "Support assistant"}
            </p>
            <p className="whitespace-pre-wrap">{m.content}</p>
            {m.sources?.map((s, i) => (
              <p className="mt-2 text-xs text-indigo-300" key={i}>
                Source: {s.title} · retrieval similarity {Math.round(s.score * 100)}%
              </p>
            ))}
          </article>
        ))}
      </div>
      {ticket && (
        <Link href={`/tickets?id=${ticket}`} className="block text-amber-300">
          View the support ticket for this conversation →
        </Link>
      )}
      <form
        onSubmit={(e) => {
          void send(e);
        }}
        className="flex gap-3"
      >
        <input
          aria-label="Your message"
          required
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
          }}
          maxLength={4000}
          className="min-w-0 flex-1 rounded bg-slate-800 p-3"
        />
        <button disabled={busy} className="rounded bg-indigo-600 px-5">
          {busy ? "Thinking…" : "Send"}
        </button>
      </form>
    </Workspace>
  );
}
