"use client";
import Link from "next/link";
import { AlertCircle, ArrowRight, Inbox, Loader2, LockKeyhole } from "lucide-react";
import { useAuthStore } from "../lib/store";
export function Workspace({
  children,
  title,
  description,
  actions,
  admin = false,
}: {
  children: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  admin?: boolean;
}): React.ReactElement {
  const { user, ready } = useAuthStore();
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-8 lg:p-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px] dark:text-slate-50">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
        {ready && user && (!admin || ["ADMIN", "SUPER_ADMIN"].includes(user.role)) && actions}
      </div>
      {!ready ? (
        <LoadingState />
      ) : !user ? (
        <EmptyState
          icon={<LockKeyhole size={26} />}
          title="Your workspace is one sign-in away"
          description="Sign in to access your conversations, knowledge base, and support team."
          action={
            <Link href="/login" className="btn-primary">
              Sign in to continue <ArrowRight size={16} />
            </Link>
          }
        />
      ) : admin && !["ADMIN", "SUPER_ADMIN"].includes(user.role) ? (
        <EmptyState
          icon={<LockKeyhole size={26} />}
          title="Administrator access required"
          description="Ask your workspace administrator to manage these settings."
        />
      ) : (
        children
      )}
    </div>
  );
}
export function ErrorMessage({ error }: { error: string }): React.ReactElement | null {
  return error ? (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <p className="min-w-0 break-words">{error}</p>
    </div>
  ) : null;
}
export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="panel flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        {icon ?? <Inbox size={26} />}
      </div>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mb-5 mt-2 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action}
    </div>
  );
}
export function LoadingState({
  label = "Loading your workspace…",
}: {
  label?: string;
}): React.ReactElement {
  return (
    <div
      role="status"
      className="panel flex items-center justify-center gap-3 p-12 text-sm text-slate-500 dark:text-slate-400"
    >
      <Loader2 size={18} className="animate-spin text-teal-600 dark:text-teal-300" />
      {label}
    </div>
  );
}
export function StatusBadge({ status }: { status: string }): React.ReactElement {
  const color = ["INDEXED", "RESOLVED", "ACTIVE"].includes(status)
    ? "bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300"
    : ["FAILED", "CRITICAL", "URGENT"].includes(status)
      ? "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300"
      : ["PROCESSING", "PENDING", "WAITING_CUSTOMER", "HIGH"].includes(status)
        ? "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${color}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/^./, (c) => c.toUpperCase())}
    </span>
  );
}
