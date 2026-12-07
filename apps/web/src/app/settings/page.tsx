"use client";
import { useEffect, useState } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage } from "../../components/workspace";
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
    <Workspace title="Workspace administration" admin>
      <ErrorMessage error={error} />
      {message && <p role="status">{message}</p>}
      {settings && (
        <form
          className="space-y-4 rounded border border-slate-700 p-5"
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
          <h2 className="text-xl">AI settings</h2>
          <label className="block">
            OpenAI model
            <input
              required
              className="ml-3 rounded bg-slate-800 p-2"
              value={settings.model}
              onChange={(e) => {
                setSettings({ ...settings, model: e.target.value });
              }}
            />
          </label>
          <label className="block">
            Retrieval similarity threshold
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              className="ml-3 rounded bg-slate-800 p-2"
              value={settings.confidenceThreshold}
              onChange={(e) => {
                setSettings({ ...settings, confidenceThreshold: Number(e.target.value) });
              }}
            />
          </label>
          <label className="block">
            Temperature
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              className="ml-3 rounded bg-slate-800 p-2"
              value={settings.temperature}
              onChange={(e) => {
                setSettings({ ...settings, temperature: Number(e.target.value) });
              }}
            />
          </label>
          <label className="block">
            Maximum answer tokens
            <input
              type="number"
              min="100"
              max="4096"
              className="ml-3 rounded bg-slate-800 p-2"
              value={settings.maxTokens}
              onChange={(e) => {
                setSettings({ ...settings, maxTokens: Number(e.target.value) });
              }}
            />
          </label>
          <label className="block">
            Assistant instructions
            <textarea
              required
              className="block w-full rounded bg-slate-800 p-2"
              value={settings.systemPrompt}
              onChange={(e) => {
                setSettings({ ...settings, systemPrompt: e.target.value });
              }}
            />
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={settings.enableEscalation}
              onChange={(e) => {
                setSettings({ ...settings, enableEscalation: e.target.checked });
              }}
            />{" "}
            Automatically hand off unanswered questions
          </label>
          <button disabled={busy} className="rounded bg-indigo-600 px-4 py-2">
            Save AI settings
          </button>
        </form>
      )}
      <section className="space-y-4">
        <h2 className="text-xl">Team and customers</h2>
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = Object.fromEntries(new FormData(form));
            void perform(async () => {
              await fetchApi("/workspace/members", { method: "POST", body: JSON.stringify(data) });
              form.reset();
              await loadMembers();
            });
          }}
        >
          <input
            name="firstName"
            aria-label="First name"
            required
            placeholder="First name"
            className="rounded bg-slate-800 p-2"
          />
          <input
            name="lastName"
            aria-label="Last name"
            required
            placeholder="Last name"
            className="rounded bg-slate-800 p-2"
          />
          <input
            name="email"
            aria-label="Email"
            type="email"
            required
            placeholder="Email"
            className="rounded bg-slate-800 p-2"
          />
          <input
            name="password"
            aria-label="Initial password"
            type="password"
            minLength={8}
            maxLength={72}
            required
            placeholder="Initial password"
            className="rounded bg-slate-800 p-2"
          />
          <select name="role" aria-label="Role" className="rounded bg-slate-800 p-2">
            <option>CUSTOMER</option>
            <option>AGENT</option>
            <option>ADMIN</option>
          </select>
          <button disabled={busy} className="rounded bg-indigo-600 px-4">
            Add member
          </button>
        </form>
        {members.map((m) => (
          <div
            key={m.id}
            className="flex flex-wrap justify-between gap-3 border-b border-slate-800 p-3"
          >
            <span>
              {m.firstName} {m.lastName} · {m.email} · {m.role} ·{" "}
              {m.isActive ? "Active" : "Disabled"}
            </span>
            {m.id !== user?.id && (
              <button
                disabled={busy}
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
      </section>
    </Workspace>
  );
}
