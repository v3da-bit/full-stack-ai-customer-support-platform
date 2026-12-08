"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  Clock3,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import {
  Workspace,
  ErrorMessage,
  StatusBadge,
  EmptyState,
  LoadingState,
} from "../../components/workspace";
interface Ticket {
  id: string;
  ticketNumber: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  assignedAgentId?: string;
  slaDueDate?: string;
  messages?: {
    id: string;
    content: string;
    isInternal: boolean;
    sender: { firstName: string; lastName: string };
  }[];
}
interface Agent {
  id: string;
  firstName: string;
  lastName: string;
}
export default function TicketsPage(): React.ReactElement {
  const { user } = useAuthStore();
  const staff = !!user && user.role !== "CUSTOMER";
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const selection = useRef(0);
  const load = useCallback(async () => {
    if (!user) {
      return;
    }
    try {
      const res = await fetchApi<{ data: Ticket[] }>(
        `/tickets${filter ? `?status=${filter}` : ""}`,
      );
      setTickets(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load tickets");
    } finally {
      setLoading(false);
    }
  }, [user, filter]);
  async function select(id: string, resetDraft = true): Promise<void> {
    const version = ++selection.current;
    const res = await fetchApi<{ data: Ticket }>(`/tickets/${id}`);
    if (version === selection.current) {
      setSelected(res.data);
      if (resetDraft) {
        setReply("");
        setInternal(false);
      }
    }
  }
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!user) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setShowCreate(true);
    }
    const id = params.get("id");
    if (id) {
      void select(id).catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Ticket not found");
      });
    }
    if (staff) {
      void fetchApi<{ data: Agent[] }>("/workspace/agents")
        .then((r) => {
          setAgents(r.data);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Agents unavailable");
        });
    }
  }, [user, staff]);
  async function perform(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError("");
    try {
      await action();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  async function update(path: string, data: unknown): Promise<void> {
    if (!selected) {
      return;
    }
    await fetchApi(`/tickets/${selected.id}/${path}`, {
      method: path === "reply" ? "POST" : "PATCH",
      body: JSON.stringify(data),
    });
    await select(selected.id, false);
  }
  const statuses = ["OPEN", "PENDING", "ASSIGNED", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"];
  const visibleTickets = tickets.filter((t) =>
    `${t.title} ${t.ticketNumber}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <Workspace
      title="Support tickets"
      description="Every conversation matters. Keep yours moving in the right direction."
      actions={
        <button
          className="btn-primary"
          onClick={() => {
            setShowCreate(!showCreate);
          }}
        >
          <Plus size={16} />
          Create ticket
        </button>
      }
    >
      <ErrorMessage error={error} />
      {showCreate && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            void perform(async () => {
              const r = await fetchApi<{ data: Ticket }>("/tickets", {
                method: "POST",
                body: JSON.stringify({ title, description }),
              });
              await select(r.data.id);
              setTitle("");
              setDescription("");
              setShowCreate(false);
            });
          }}
        >
          <div className="panel-heading">
            <h2 className="text-sm font-semibold">How can we help?</h2>
            <button
              type="button"
              aria-label="Close new ticket form"
              className="btn-ghost px-2"
              onClick={() => {
                setShowCreate(false);
              }}
            >
              <X size={17} />
            </button>
          </div>
          <div className="grid gap-4 p-5">
            <label className="field">
              Subject
              <input
                aria-label="Ticket title"
                required
                minLength={3}
                maxLength={200}
                placeholder="A short summary of what you need"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                }}
              />
            </label>
            <label className="field">
              Tell us more
              <textarea
                aria-label="Ticket description"
                required
                minLength={10}
                maxLength={20000}
                placeholder="What happened, and how can we help?"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                }}
              />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setShowCreate(false);
                }}
              >
                Cancel
              </button>
              <button disabled={busy} className="btn-primary">
                {busy && <Loader2 size={15} className="animate-spin" />}Submit ticket
              </button>
            </div>
          </div>
        </form>
      )}
      <section className="panel overflow-hidden">
        <div className="panel-heading">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold">Your support queue</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {tickets.length}
            </span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-48">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-3 text-slate-500 dark:text-slate-400"
              />
              <input
                aria-label="Search tickets"
                placeholder="Search tickets…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
                style={{ paddingLeft: 33 }}
              />
            </div>
            <select
              aria-label="Filter ticket status"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
              }}
              style={{ width: "auto", maxWidth: "100%" }}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status.toLowerCase().replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <button
              title="Refresh tickets"
              aria-label="Refresh tickets"
              className="btn-ghost px-2"
              disabled={busy}
              onClick={() => {
                void perform(async () => {
                  if (selected) {
                    await select(selected.id, false);
                  }
                });
              }}
            >
              <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
        <div className={"grid lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.5fr)]"}>
          <div
            className={`max-h-[730px] overflow-y-auto lg:border-r lg:border-slate-200 dark:border-slate-700 ${selected ? "hidden lg:block" : ""}`}
          >
            {loading ? (
              <LoadingState label="Loading tickets…" />
            ) : !visibleTickets.length ? (
              <EmptyState
                icon={<TicketIcon size={25} />}
                title={filter || search ? "No matching tickets" : "All clear for now"}
                description={
                  filter || search
                    ? "Try a different search or status filter."
                    : "Create a ticket or ask your assistant for help. Your requests will appear here."
                }
              />
            ) : (
              visibleTickets.map((t) => (
                <button
                  className={`w-full border-b border-slate-100 p-5 text-left transition last:border-0 dark:border-slate-800 ${selected?.id === t.id ? "border-l-[3px] border-l-teal-600 bg-teal-50/50 dark:bg-teal-950/50" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}
                  key={t.id}
                  disabled={busy}
                  onClick={() => {
                    void perform(() => select(t.id));
                  }}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      #{t.ticketNumber}
                    </span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="break-words text-sm font-medium leading-6">{t.title}</p>
                  <div className="mt-3 flex items-center gap-2 text-[11px] capitalize text-slate-500 dark:text-slate-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${["CRITICAL", "URGENT", "HIGH"].includes(t.priority) ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-600"}`}
                    />
                    {t.priority.toLowerCase()} priority
                  </div>
                </button>
              ))
            )}
          </div>
          {selected ? (
            <section className="min-w-0">
              <div className="border-b border-slate-100 p-5 dark:border-slate-800">
                <button
                  className="btn-ghost mb-3 pl-0 lg:hidden"
                  onClick={() => {
                    setSelected(null);
                  }}
                >
                  <ArrowLeft size={15} />
                  Back to tickets
                </button>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    #{selected.ticketNumber}
                  </span>
                  <StatusBadge status={selected.status} />
                  <StatusBadge status={selected.priority} />
                </div>
                <h2 className="break-words text-lg font-semibold leading-7">{selected.title}</h2>
                {selected.slaDueDate && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Clock3 size={13} />
                    Response due {new Date(selected.slaDueDate).toLocaleString()}
                  </p>
                )}
                {staff && (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <label className="field text-xs">
                      Status
                      <select
                        aria-label="Ticket status"
                        disabled={busy}
                        value={selected.status}
                        onChange={(e) => {
                          void perform(() => update("status", { status: e.target.value }));
                        }}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status.toLowerCase().replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field text-xs">
                      Assigned to
                      <select
                        aria-label="Assigned agent"
                        disabled={busy}
                        value={selected.assignedAgentId ?? ""}
                        onChange={(e) => {
                          void perform(() => update("assign", { agentId: e.target.value }));
                        }}
                      >
                        <option value="" disabled>
                          Choose an agent
                        </option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.firstName} {a.lastName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
              <div className="max-h-96 space-y-5 overflow-y-auto p-5">
                <div>
                  <p className="eyebrow mb-2">Original request</p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-600 dark:text-slate-300">
                    {selected.description}
                  </p>
                </div>
                {selected.messages?.map((m) => (
                  <article
                    key={m.id}
                    className={`rounded-xl border p-4 ${m.isInternal ? "border-amber-100 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/60" : "border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800"}`}
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border bg-white text-[10px] font-medium dark:bg-slate-900">
                        {m.sender.firstName[0]}
                      </span>
                      <p className="text-xs font-semibold">
                        {m.sender.firstName} {m.sender.lastName}
                      </p>
                      {m.isInternal && (
                        <span className="text-[10px] text-amber-700 dark:text-amber-300">
                          Internal note
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {m.content}
                    </p>
                  </article>
                ))}
              </div>
              <form
                className="space-y-3 border-t border-slate-100 p-5 dark:border-slate-800"
                onSubmit={(e) => {
                  e.preventDefault();
                  void perform(async () => {
                    await update("reply", { content: reply, isInternal: internal });
                    setReply("");
                  });
                }}
              >
                <label className="field text-xs">
                  {internal ? "Private note to your team" : "Your reply"}
                  <textarea
                    aria-label="Reply"
                    required
                    maxLength={20000}
                    disabled={busy || selected.status === "CLOSED"}
                    value={reply}
                    placeholder={
                      selected.status === "CLOSED"
                        ? "This ticket is closed. Reopen it to continue."
                        : "Write a helpful reply…"
                    }
                    onChange={(e) => {
                      setReply(e.target.value);
                    }}
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {staff ? (
                    <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={internal}
                        onChange={(e) => {
                          setInternal(e.target.checked);
                        }}
                      />
                      Internal note (staff only)
                    </label>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Your team will see your reply.
                    </span>
                  )}
                  <button
                    disabled={busy || selected.status === "CLOSED" || !reply.trim()}
                    className="btn-primary"
                  >
                    <Send size={14} />
                    Send reply
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <div className="hidden min-h-[480px] items-center justify-center bg-slate-50/30 p-8 lg:flex dark:bg-slate-800/30">
              <div className="text-center">
                <span className="mb-4 inline-flex rounded-2xl border border-slate-200 bg-white p-4 text-slate-300 dark:border-slate-700 dark:bg-slate-900">
                  <MessageSquare size={29} />
                </span>
                <h2 className="text-base font-medium text-slate-600 dark:text-slate-300">
                  A conversation worth your attention
                </h2>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Select a ticket to see the details and send a reply.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </Workspace>
  );
}
