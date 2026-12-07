"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage } from "../../components/workspace";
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
  useEffect(() => {
    if (!user) {
      return;
    }
    const load = (): void => {
      void fetchApi<{ data: Notification[] }>("/workspace/notifications")
        .then((r) => {
          setItems(r.data);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Notifications unavailable");
        });
    };
    load();
    const timer = setInterval(load, 15000);
    return () => {
      clearInterval(timer);
    };
  }, [user]);
  return (
    <Workspace title="Notifications">
      <ErrorMessage error={error} />
      {!items.length && <p>No notifications yet.</p>}
      {items.map((item) => (
        <article className="space-y-2 rounded border border-slate-700 p-4" key={item.id}>
          <h2>{item.title}</h2>
          <p>{item.message}</p>
          {item.link?.startsWith("/") && !item.link.startsWith("//") && (
            <Link href={item.link}>Open ticket</Link>
          )}
          {!item.isRead && (
            <button
              className="ml-4"
              onClick={() => {
                void fetchApi(`/workspace/notifications/${item.id}`, { method: "PATCH" })
                  .then(() => {
                    setItems((prev) =>
                      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
                    );
                  })
                  .catch((e: unknown) => {
                    setError(e instanceof Error ? e.message : "Update failed");
                  });
              }}
            >
              Mark read
            </button>
          )}
        </article>
      ))}
    </Workspace>
  );
}
