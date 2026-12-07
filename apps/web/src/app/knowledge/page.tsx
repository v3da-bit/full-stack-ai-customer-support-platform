"use client";
import { useEffect, useState, useCallback } from "react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import { Workspace, ErrorMessage } from "../../components/workspace";
interface Document {
  id: string;
  title: string;
  status: string;
  chunkCount: number;
  errorMessage?: string;
}
export default function KnowledgePage(): React.ReactElement {
  const { user } = useAuthStore();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const load = useCallback(async () => {
    if (!user) {
      return;
    }
    try {
      const res = await fetchApi<{ data: Document[] }>("/documents");
      setDocuments(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load documents");
    }
  }, [user]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      void load();
    }, 5000);
    return () => {
      clearInterval(timer);
    };
  }, [load]);
  async function upload(e: React.SyntheticEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      if (file) {
        body.append("file", file);
      } else {
        body.append("url", url);
      }
      await fetchApi("/documents/upload", { method: "POST", body });
      await load();
      setUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  async function action(id: string, retry = false): Promise<void> {
    setError("");
    setBusy(true);
    try {
      await fetchApi(`/documents/${id}${retry ? "/retry" : ""}`, {
        method: retry ? "POST" : "DELETE",
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Workspace title="Knowledge base" admin>
      <ErrorMessage error={error} />
      <form
        onSubmit={(e) => {
          void upload(e);
        }}
        className="space-y-4 rounded border border-slate-700 p-5"
      >
        <label className="block">
          Upload a document
          <input
            aria-label="Document file"
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
            }}
            className="block p-2"
          />
        </label>
        <label className="block">
          Or import a public web page
          <input
            aria-label="Public URL"
            type="url"
            value={url}
            disabled={!!file}
            onChange={(e) => {
              setUrl(e.target.value);
            }}
            className="ml-3 rounded bg-slate-800 p-2"
            placeholder="https://example.com/help"
          />
        </label>
        <button
          disabled={busy || (!file && !url)}
          className="rounded bg-indigo-600 px-4 py-2 disabled:opacity-50"
        >
          {busy ? "Working…" : "Upload and index"}
        </button>
        <p className="text-sm text-slate-400">
          Up to 50 MB. Scanned PDFs must be converted to searchable text first.
        </p>
      </form>
      {!documents.length && <p>No documents yet.</p>}
      {documents.map((doc) => (
        <article key={doc.id} className="space-y-2 rounded border border-slate-800 p-4">
          <h2>{doc.title}</h2>
          <p>
            {doc.status} · {doc.chunkCount} chunks
          </p>
          {doc.errorMessage && <p className="text-red-300">{doc.errorMessage}</p>}
          <button
            disabled={busy || ["PENDING", "PROCESSING"].includes(doc.status)}
            onClick={() => {
              if (confirm(`Delete ${doc.title}?`)) {
                void action(doc.id);
              }
            }}
            className="mr-4 text-red-300"
          >
            Delete
          </button>
          {doc.status === "FAILED" && (
            <button
              disabled={busy}
              onClick={() => {
                void action(doc.id, true);
              }}
            >
              Retry indexing
            </button>
          )}
        </article>
      ))}
    </Workspace>
  );
}
