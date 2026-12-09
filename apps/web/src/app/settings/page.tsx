"use client";
import { useEffect, useState } from "react";
import { Check, Loader2, Plus, Settings2, ShieldCheck, Users } from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage, StatusBadge, LoadingState } from "../../components/workspace";
interface Settings {
  model: string;
  temperature: number;
  maxTokens: number;
  confidenceThreshold: number;
  systemPrompt: string;
  enableEscalation: boolean;
}
interface Member {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: boolean;
}
export default function SettingsPage(): React.ReactElement {
  const { user } = useAuthStore();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"ai" | "team">("ai");
  async function loadMembers(): Promise<void> {
    const r = await fetchApi<{ data: Member[] }>("/workspace/members");
    setMembers(r.data);
  }
  useEffect(() => {
    if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return;
    }
    void Promise.all([
      fetchApi<{ data: Settings }>("/workspace/settings").then((r) => {
        setSettings(r.data);
      }),
      loadMembers(),
    ]).catch((e: unknown) => {
      setError(e instanceof Error ? e.message : "Could not load workspace");
    });
  }, [user]);
  async function perform(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage("Saved successfully.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Workspace
      title="Workspace settings"
      description="Make this space work for your team, your customers, and your way of helping."
      admin
    >
      <div
        className="flex gap-1 border-b border-slate-200 dark:border-slate-700"
        role="tablist"
        aria-label="Workspace settings"
        onKeyDown={(e) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            return;
          }
          e.preventDefault();
          const next =
            e.key === "Home" ? "ai" : e.key === "End" ? "team" : tab === "ai" ? "team" : "ai";
          setTab(next);
          document.getElementById(`${next}-tab`)?.focus();
        }}
      >
        <button
          role="tab"
          id="ai-tab"
          tabIndex={tab === "ai" ? 0 : -1}
          aria-selected={tab === "ai"}
          aria-controls="ai-panel"
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${tab === "ai" ? "border-teal-700 text-teal-800 dark:text-teal-300" : "border-transparent text-slate-500 dark:text-slate-400"}`}
          onClick={() => {
            setTab("ai");
            setMessage("");
          }}
        >
          <Settings2 size={16} />
          AI assistant
        </button>
        <button
          role="tab"
          id="team-tab"
          tabIndex={tab === "team" ? 0 : -1}
          aria-selected={tab === "team"}
          aria-controls="team-panel"
          className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${tab === "team" ? "border-teal-700 text-teal-800 dark:text-teal-300" : "border-transparent text-slate-500 dark:text-slate-400"}`}
          onClick={() => {
            setTab("team");
            setMessage("");
          }}
        >
          <Users size={16} />
          Team & customers
        </button>
      </div>
      <ErrorMessage error={error} />
      {message && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300"
        >
          <Check size={17} />
          {message}
        </p>
      )}
      {tab === "ai" && (
        <div
          role="tabpanel"
          id="ai-panel"
          aria-labelledby="ai-tab"
          className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
        >
          {settings ? (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                void perform(async () => {
                  await fetchApi("/workspace/settings", {
                    method: "PUT",
                    body: JSON.stringify(settings),
                  });
                });
              }}
            >
              <div className="panel-heading">
                <div>
                  <h2 className="text-sm font-semibold">Your assistant, your approach</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Fine-tune how your assistant responds.
                  </p>
                </div>
                <span className="icon-tile h-9 w-9">
                  <Settings2 size={17} />
                </span>
              </div>
              <fieldset disabled={busy} className="space-y-5 p-5 sm:p-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="field">
                    OpenAI model
                    <input
                      required
                      value={settings.model}
                      onChange={(e) => {
                        setSettings({ ...settings, model: e.target.value });
                      }}
                    />
                    <span className="field-help">A model available to your OpenAI account.</span>
                  </label>
                  <label className="field">
                    Maximum answer tokens
                    <input
                      type="number"
                      required
                      min="100"
                      max="4096"
                      value={settings.maxTokens}
                      onChange={(e) => {
                        setSettings({ ...settings, maxTokens: Number(e.target.value) });
                      }}
                    />
                    <span className="field-help">Controls the maximum length of a response.</span>
                  </label>
                  <label className="field">
                    Retrieval similarity threshold
                    <input
                      type="number"
                      required
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.confidenceThreshold}
                      onChange={(e) => {
                        setSettings({ ...settings, confidenceThreshold: Number(e.target.value) });
                      }}
                    />
                    <span className="field-help">
                      Higher values require a closer knowledge match.
                    </span>
                  </label>
                  <label className="field">
                    Temperature
                    <input
                      type="number"
                      required
                      min="0"
                      max="2"
                      step="0.1"
                      value={settings.temperature}
                      onChange={(e) => {
                        setSettings({ ...settings, temperature: Number(e.target.value) });
                      }}
                    />
                    <span className="field-help">Lower values keep answers more consistent.</span>
                  </label>
                </div>
                <label className="field">
                  Assistant instructions
                  <textarea
                    required
                    rows={5}
                    maxLength={8000}
                    value={settings.systemPrompt}
                    onChange={(e) => {
                      setSettings({ ...settings, systemPrompt: e.target.value });
                    }}
                  />
                  <span className="field-help">
                    Describe your tone and how you’d like customers to be helped.
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={settings.enableEscalation}
                    onChange={(e) => {
                      setSettings({ ...settings, enableEscalation: e.target.checked });
                    }}
                  />
                  <span>
                    <span className="block text-sm font-medium">
                      Automatically hand off unanswered questions
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                      Create a ticket when the assistant needs your team’s expertise.
                    </span>
                  </span>
                </label>
                <div className="flex justify-end border-t border-slate-100 pt-5 dark:border-slate-800">
                  <button disabled={busy} className="btn-primary">
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    Save AI settings
                  </button>
                </div>
              </fieldset>
            </form>
          ) : (
            !error && <LoadingState label="Loading assistant settings…" />
          )}
          <aside className="rounded-xl border border-teal-100 bg-teal-50/70 p-5 dark:border-teal-800 dark:bg-teal-950/70">
            <ShieldCheck size={23} className="mb-4 text-teal-700 dark:text-teal-300" />
            <h2 className="text-sm font-semibold text-teal-900 dark:text-teal-300">
              Helpful by design
            </h2>
            <p className="mt-2 text-xs leading-6 text-teal-800/75 dark:text-teal-200/90">
              Your assistant answers from your organization’s knowledge. When it can’t find a
              reliable answer, your team can step in.
            </p>
            <p className="mt-3 text-xs leading-6 text-teal-800/75 dark:text-teal-200/90">
              Customers can always ask for a human, even when automatic handoff is turned off.
            </p>
          </aside>
        </div>
      )}
      {tab === "team" && (
        <section role="tabpanel" id="team-panel" aria-labelledby="team-tab" className="space-y-6">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              void perform(async () => {
                await fetchApi("/workspace/members", {
                  method: "POST",
                  body: JSON.stringify(data),
                });
                form.reset();
                await loadMembers();
              });
            }}
          >
            <div className="panel-heading">
              <div>
                <h2 className="text-sm font-semibold">Bring someone on board</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a team member or customer to your workspace.
                </p>
              </div>
              <Users size={19} className="text-slate-500 dark:text-slate-400" />
            </div>
            <fieldset disabled={busy} className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="field">
                First name
                <input name="firstName" required autoComplete="off" placeholder="Jane" />
              </label>
              <label className="field">
                Last name
                <input name="lastName" required autoComplete="off" placeholder="Doe" />
              </label>
              <label className="field">
                Email
                <input name="email" type="email" required placeholder="jane@company.com" />
              </label>
              <label className="field">
                Initial password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  placeholder="At least 8 characters"
                />
              </label>
              <label className="field">
                Role
                <select name="role" aria-label="Role">
                  <option value="CUSTOMER">Customer</option>
                  <option value="AGENT">Support agent</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </label>
              <div className="flex items-end">
                <button disabled={busy} className="btn-primary w-full">
                  <Plus size={16} />
                  Add member
                </button>
              </div>
              <p className="field-help sm:col-span-2 lg:col-span-3">
                Share the initial password securely. Members can reset it from the sign-in page.
              </p>
            </fieldset>
          </form>
          <div className="panel overflow-hidden">
            <div className="panel-heading">
              <h2 className="text-sm font-semibold">
                Workspace members{" "}
                <span className="ml-2 rounded bg-slate-100 px-2 py-1 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {members.length}
                </span>
              </h2>
            </div>
            {members.map((m) => (
              <div key={m.id} className="record-row">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {m.firstName[0]}
                  {m.lastName[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {m.firstName} {m.lastName}
                    {m.id === user?.id && (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        (you)
                      </span>
                    )}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">
                    {m.email}
                  </p>
                </div>
                <span className="text-xs capitalize text-slate-500 dark:text-slate-400">
                  {m.role.toLowerCase().replaceAll("_", " ")}
                </span>
                <StatusBadge status={m.isActive ? "ACTIVE" : "DISABLED"} />
                {m.id !== user?.id && (
                  <button
                    disabled={busy}
                    className={`btn-ghost text-xs ${m.isActive ? "text-red-600 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950" : "text-teal-700 dark:text-teal-300"}`}
                    onClick={() => {
                      void perform(async () => {
                        await fetchApi(`/workspace/members/${m.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ isActive: !m.isActive }),
                        });
                        await loadMembers();
                      });
                    }}
                  >
                    {m.isActive ? "Disable" : "Enable"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </Workspace>
  );
}
