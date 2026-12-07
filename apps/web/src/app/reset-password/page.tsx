"use client";
import Link from "next/link";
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
    <main className="mx-auto max-w-md space-y-5 p-8">
      <h1 className="text-2xl">Reset password</h1>
      <ErrorMessage error={error} />
      {message && <p role="status">{message}</p>}
      <form
        onSubmit={(e) => {
          void submit(e);
        }}
        className="space-y-4"
      >
        {token ? (
          <input
            aria-label="New password"
            type="password"
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
            placeholder="New password"
            className="w-full rounded bg-slate-800 p-3"
          />
        ) : (
          <input
            aria-label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            placeholder="Your email"
            className="w-full rounded bg-slate-800 p-3"
          />
        )}
        <button disabled={busy} className="rounded bg-indigo-600 px-4 py-2">
          {token ? "Set password" : "Send reset link"}
        </button>
      </form>
      <Link href="/login">Back to sign in</Link>
    </main>
  );
}
