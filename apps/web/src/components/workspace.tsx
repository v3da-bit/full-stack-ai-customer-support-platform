"use client";
import Link from "next/link";
import { useAuthStore } from "../lib/store";
export function Workspace({
  children,
  title,
  admin = false,
}: {
  children: React.ReactNode;
  title: string;
  admin?: boolean;
}): React.ReactElement {
  const { user, ready } = useAuthStore();
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      {!ready ? (
        <p>Loading session…</p>
      ) : !user ? (
        <Link href="/login">Sign in to continue.</Link>
      ) : admin && !["ADMIN", "SUPER_ADMIN"].includes(user.role) ? (
        <p>Administrator access required.</p>
      ) : (
        children
      )}
    </main>
  );
}
export function ErrorMessage({ error }: { error: string }): React.ReactElement | null {
  return error ? (
    <p role="alert" className="rounded border border-red-700 bg-red-950 p-3 text-red-200">
      {error}
    </p>
  ) : null;
}
