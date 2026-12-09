"use client";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { AuthFrame } from "../../components/auth-frame";
import { useEffect, useState } from "react";
import { fetchApi } from "../../lib/api";
import { ErrorMessage } from "../../components/workspace";
export default function ResetPasswordPage(): React.ReactElement {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);
  async function submit(e: React.SyntheticEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await fetchApi(token ? "/auth/reset-password" : "/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(token ? { token, password } : { email }),
      });
      setMessage(
        token
          ? "Password reset. You can now sign in."
          : "If that account exists, a reset link will be emailed.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthFrame>
      <section className="auth-card">
        <span className="icon-tile mb-5">
          <KeyRound size={23} />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">
          {token ? "Choose a new password" : "Let’s get you back in"}
        </h1>
        <p className="mb-6 mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {token
            ? "Make it memorable for you, and hard to guess for anyone else."
            : "Enter your account email and we’ll send a password reset link."}
        </p>
        <ErrorMessage error={error} />
        {message ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm leading-6 text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300"
          >
            <CheckCircle2 size={20} className="mt-1 shrink-0" />
            {message}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              void submit(e);
            }}
            className="mt-4 space-y-5"
          >
            {token ? (
              <label className="field">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  placeholder="At least 8 characters"
                />
              </label>
            ) : (
              <label className="field">
                Email address
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                  }}
                  placeholder="you@company.com"
                />
              </label>
            )}
            <button disabled={busy} className="btn-primary w-full">
              {busy && <Loader2 size={16} className="animate-spin" />}
              {token ? "Set password" : "Send reset link"}
            </button>
          </form>
        )}
        <Link
          href="/login"
          className="mt-6 flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
        >
          <ArrowLeft size={14} />
          Back to sign in
        </Link>
      </section>
    </AuthFrame>
  );
}
