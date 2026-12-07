"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthStore } from "../lib/store";
export function Navigation(): React.ReactElement {
  const { user, restore, logout } = useAuthStore();
  const [error, setError] = useState("");
  useEffect(() => {
    void restore();
    const expire = (): void => {
      useAuthStore.setState({ user: null });
    };
    window.addEventListener("session-expired", expire);
    return () => {
      window.removeEventListener("session-expired", expire);
    };
  }, [restore]);
  return (
    <header className="border-b border-slate-800 p-4">
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-5">
        <Link href="/" className="font-bold">
          NexusAI Support
        </Link>
        <Link href="/chat">Chat</Link>
        <Link href="/tickets">Tickets</Link>
        {user && user.role !== "CUSTOMER" && <Link href="/knowledge">Knowledge</Link>}
        {user && ["ADMIN", "SUPER_ADMIN"].includes(user.role) && (
          <Link href="/settings">Workspace</Link>
        )}
        {user && <Link href="/notifications">Notifications</Link>}
        <div className="ml-auto">
          {user ? (
            <button
              onClick={() => {
                void logout().catch((e: unknown) => {
                  setError(e instanceof Error ? e.message : "Logout failed");
                });
              }}
            >
              Sign out ({user.firstName})
            </button>
          ) : (
            <Link href="/login">Sign in</Link>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
      </nav>
    </header>
  );
}
