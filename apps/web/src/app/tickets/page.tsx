"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage } from "../../components/workspace";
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
    }
  }, [user, filter]);
  async function select(id: string): Promise<void> {
    const res = await fetchApi<{ data: Ticket }>(`/tickets/${id}`);
    setSelected(res.data);
  }
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!user) {
      return;
    }
    const id = new URLSearchParams(window.location.search).get("id");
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
    await select(selected.id);
  }
  const statuses = ["OPEN", "PENDING", "ASSIGNED", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"];
  return (
    <Workspace title="Support tickets">
      <ErrorMessage error={error} />
      <form
        className="flex flex-wrap gap-3"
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
          });
        }}
      >
        <input
          aria-label="Ticket title"
          required
          minLength={5}
          maxLength={200}
          placeholder="Ticket title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
          }}
          className="rounded bg-slate-800 p-3"
        />
        <input
          aria-label="Ticket description"
          required
          minLength={10}
          placeholder="Describe the issue"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
          }}
          className="flex-1 rounded bg-slate-800 p-3"
        />
        <button disabled={busy} className="rounded bg-indigo-600 px-4">
          Create ticket
        </button>
      </form>
      <select
        aria-label="Filter ticket status"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
        }}
        className="rounded bg-slate-800 p-2"
      >
        <option value="">All statuses</option>
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <button
        onClick={() => {
          void perform(async () => {
            if (selected) {
              await select(selected.id);
            }
          });
        }}
        disabled={busy}
        className="ml-4"
      >
        Refresh
      </button>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          {!tickets.length && <p>No tickets found.</p>}
          {tickets.map((t) => (
            <button
              className="block w-full rounded border border-slate-700 p-4 text-left"
              key={t.id}
              disabled={busy}
              onClick={() => {
                void perform(() => select(t.id));
              }}
            >
              #{t.ticketNumber} {t.title}
              <span className="block text-sm text-slate-400">
                {t.status} · {t.priority}
              </span>
            </button>
          ))}
        </div>
        {selected && (
          <section className="space-y-4 rounded border border-slate-700 p-4">
            <h2 className="text-xl">
              #{selected.ticketNumber} {selected.title}
            </h2>
            <p className="whitespace-pre-wrap">{selected.description}</p>
            <p>Status: {selected.status}</p>
            {selected.slaDueDate && (
              <p className="text-sm">
                Response due: {new Date(selected.slaDueDate).toLocaleString()}
              </p>
            )}
            {staff && (
              <div className="flex flex-wrap gap-3">
                <select
                  aria-label="Ticket status"
                  disabled={busy}
                  value={selected.status}
                  onChange={(e) => {
                    void perform(() => update("status", { status: e.target.value }));
                  }}
                  className="rounded bg-slate-800 p-2"
                >
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <select
                  aria-label="Assigned agent"
                  disabled={busy}
                  value={selected.assignedAgentId ?? ""}
                  onChange={(e) => {
                    void perform(() => update("assign", { agentId: e.target.value }));
                  }}
                  className="rounded bg-slate-800 p-2"
                >
                  <option value="" disabled>
                    Assign an agent
                  </option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selected.messages?.map((m) => (
              <article key={m.id} className="rounded bg-slate-800 p-3">
                <p className="text-xs text-slate-400">
                  {m.sender.firstName} {m.sender.lastName}
                  {m.isInternal ? " · Internal note" : ""}
                </p>
                <p className="whitespace-pre-wrap">{m.content}</p>
              </article>
            ))}
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void perform(async () => {
                  await update("reply", { content: reply, isInternal: internal });
                  setReply("");
                });
              }}
            >
              <textarea
                aria-label="Reply"
                required
                value={reply}
                onChange={(e) => {
                  setReply(e.target.value);
                }}
                className="w-full rounded bg-slate-800 p-3"
              />
              {staff && (
                <label className="block">
                  <input
                    type="checkbox"
                    checked={internal}
                    onChange={(e) => {
                      setInternal(e.target.checked);
                    }}
                  />{" "}
                  Internal note (staff only)
                </label>
              )}
              <button
                disabled={busy || selected.status === "CLOSED"}
                className="rounded bg-indigo-600 px-4 py-2"
              >
                Send reply
              </button>
            </form>
          </section>
        )}
      </div>
    </Workspace>
  );
}
