"use client";

import Link from "next/link";
import type React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  Building,
  KeyRound,
  Mail,
  User,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore, type UserSession } from "../../lib/store";

interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: UserSession;
    tokens: {
      accessToken: string;
      refreshToken: string;
    };
  };
}

export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [organizationName, setOrganizationName] = useState("");

  const handleSubmit = (e: React.SyntheticEvent): void => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const performAuth = async (): Promise<void> => {
      try {
        if (isRegister) {
          const res = await fetchApi<AuthResponse>("/auth/register", {
            method: "POST",
            body: JSON.stringify({ email, password, firstName, lastName, organizationName }),
          });
          setAuth(res.data.user, res.data.tokens.accessToken);
          setSuccess("Organization registered successfully!");
          setTimeout(() => {
            router.push("/chat");
          }, 1000);
        } else {
          const res = await fetchApi<AuthResponse>("/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
          });
          setAuth(res.data.user, res.data.tokens.accessToken);
          setSuccess("Authenticated successfully!");
          setTimeout(() => {
            router.push("/chat");
          }, 800);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Authentication failed");
      } finally {
        setLoading(false);
      }
    };

    void performAuth();
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl backdrop-blur-xl">
        <div className="space-y-2 text-center">
          <Link href="/reset-password">Forgot your password?</Link>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-600/20 text-indigo-400">
            <Bot className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {isRegister ? "Register Organization" : "Welcome Back"}
          </h1>
          <p className="text-sm text-slate-400">
            {isRegister
              ? "Create your SaaS multi-tenant workspace & admin account"
              : "Sign in to access your AI Support Dashboard"}
          </p>
        </div>

        {error && (
          <div className="flex items-center space-x-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center space-x-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label
                  htmlFor="organizationName"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Organization Name
                </label>
                <div className="relative mt-1">
                  <Building className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    id="organizationName"
                    value={organizationName}
                    onChange={(e) => {
                      setOrganizationName(e.target.value);
                    }}
                    placeholder="Acme Inc."
                    className="w-full rounded-lg border border-slate-800 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="firstName" className="block text-xs font-semibold text-slate-300">
                    First Name
                  </label>
                  <div className="relative mt-1">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      id="firstName"
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                      }}
                      placeholder="Jane"
                      className="w-full rounded-lg border border-slate-800 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="lastName" className="block text-xs font-semibold text-slate-300">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    id="lastName"
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                    }}
                    placeholder="Doe"
                    className="w-full rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-300">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                id="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                placeholder="name@company.com"
                className="w-full rounded-lg border border-slate-800 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-300">
              Password
            </label>
            <div className="relative mt-1">
              <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                id="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-800 bg-slate-950/60 py-2 pl-9 pr-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center space-x-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            <span>
              {loading ? "Processing..." : isRegister ? "Create Organization" : "Sign In"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="border-t border-slate-800 pt-4 text-center">
          <button
            onClick={() => {
              setIsRegister(!isRegister);
            }}
            className="text-xs text-indigo-400 hover:underline"
          >
            {isRegister
              ? "Already have an account? Sign In"
              : "Need an enterprise workspace? Register Organization"}
          </button>
        </div>
      </div>
    </div>
  );
}
