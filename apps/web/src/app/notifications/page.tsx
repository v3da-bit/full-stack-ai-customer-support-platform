"use client";
import Link from "next/link";
import { ArrowUpRight, Bell, Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage, EmptyState, LoadingState } from "../../components/workspace";
interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
}
export default function NotificationsPage(): React.ReactElement {
  const { user } = useAuthStore();
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState<string | null>(null);
  useEffect(() => {
    if (!user) {
      return;
    }
    const load = (): void => {
      void fetchApi<{ data: Notification[] }>("/workspace/notifications")
        .then((r) => {
          setItems(r.data);
          setLoading(false);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Notifications unavailable");
          setLoading(false);
        });
    };
    load();
    const timer = setInterval(load, 15000);
    return () => {
      clearInterval(timer);
    };
  }, [user]);
  async function markRead(id: string): Promise<void> {
    setMarking(id);
    try {
      await fetchApi(`/workspace/notifications/${id}`, { method: "PATCH" });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update notification");
    } finally {
      setMarking(null);
    }
  }
  return (
    <Workspace
      title="Notifications"
      description="The updates that matter, all in one place."
      actions={
        <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300">
          {items.filter((item) => !item.isRead).length} unread
        </span>
      }
    >
      <ErrorMessage error={error} />
      {loading ? (
        <LoadingState label="Loading notifications…" />
      ) : !items.length ? (
        <EmptyState
          icon={<Bell size={25} />}
          title="You’re all caught up"
          description="Ticket assignments, handoffs, and important updates will appear here. We’ll keep you in the loop."
        />
      ) : (
        <section className="panel overflow-hidden">
          {items.map((item) => (
            <article
              key={item.id}
              className={`flex items-start gap-4 border-b border-slate-100 p-5 last:border-0 dark:border-slate-800 ${item.isRead ? "" : "bg-teal-50/30 dark:bg-teal-950/30"}`}
            >
              <span
                className={`mt-1 rounded-xl p-2.5 ${item.isRead ? "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" : "bg-teal-100/70 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300"}`}
              >
                <Bell size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  {item.title}
                  {!item.isRead && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                  )}
                </h2>
                <p className="mt-2 break-words text-sm leading-6 text-slate-500 dark:text-slate-400">
                  {item.message}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {item.link?.startsWith("/") && !item.link.startsWith("//") && (
                    <Link
                      href={item.link}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300"
                    >
                      Open ticket
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                  {!item.isRead && (
                    <button
                      disabled={marking === item.id}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                      onClick={() => {
                        void markRead(item.id);
                      }}
                    >
                      {marking === item.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Check size={13} />
                      )}
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </Workspace>
  );
}
