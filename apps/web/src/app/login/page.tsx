"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Sparkles } from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore, type UserSession } from "../../lib/store";
import { AuthFrame } from "../../components/auth-frame";
import { ErrorMessage } from "../../components/workspace";
interface AuthResponse {
  data: { user: UserSession; tokens: { accessToken: string } };
}
export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  async function submit(e: React.SyntheticEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetchApi<AuthResponse>(isRegister ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(
          isRegister
            ? { email, password, firstName, lastName, organizationName }
            : { email, password },
        ),
      });
      setAuth(res.data.user, res.data.tokens.accessToken);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthFrame>
      <section className="auth-card">
        <span className="icon-tile mb-5 h-10 w-10">
          <Sparkles size={20} />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">
          {isRegister ? "A fresh start for your team" : "Welcome back"}
        </h1>
        <p className="mb-6 mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {isRegister
            ? "Create a workspace and make great support a team effort."
            : "Sign in to pick up where you left off."}
        </p>
        <ErrorMessage error={error} />
        <form
          onSubmit={(e) => {
            void submit(e);
          }}
          className="mt-5 space-y-4"
        >
          <fieldset disabled={loading} className="space-y-4">
            {isRegister && (
              <>
                <label className="field">
                  Organization name
                  <input
                    autoComplete="organization"
                    required
                    minLength={2}
                    value={organizationName}
                    onChange={(e) => {
                      setOrganizationName(e.target.value);
                    }}
                    placeholder="Acme Inc."
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="field">
                    First name
                    <input
                      autoComplete="given-name"
                      required
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                      }}
                      placeholder="Jane"
                    />
                  </label>
                  <label className="field">
                    Last name
                    <input
                      autoComplete="family-name"
                      required
                      value={lastName}
                      onChange={(e) => {
                        setLastName(e.target.value);
                      }}
                      placeholder="Doe"
                    />
                  </label>
                </div>
              </>
            )}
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
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                {!isRegister && (
                  <Link
                    href="/reset-password"
                    className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-300"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={visible ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  minLength={isRegister ? 8 : undefined}
                  maxLength={72}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  aria-pressed={visible}
                  className="absolute right-2 top-1.5 rounded p-1.5 text-slate-500 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300"
                  onClick={() => {
                    setVisible(!visible);
                  }}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? "Please wait…" : isRegister ? "Create workspace" : "Sign in"}
              {!loading && <ArrowRight size={16} />}
            </button>
          </fieldset>
        </form>
        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {isRegister ? "Already have an account? " : "New to NexusAI? "}
          <button
            disabled={loading}
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }}
            className="font-semibold text-teal-700 hover:underline dark:text-teal-300"
          >
            {isRegister ? "Sign in" : "Create a workspace"}
          </button>
        </div>
      </section>
    </AuthFrame>
  );
}
