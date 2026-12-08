"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../lib/store";
import {
  Workspace,
  ErrorMessage,
  StatusBadge,
  EmptyState,
  LoadingState,
} from "../../components/workspace";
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
  const [mode, setMode] = useState<"file" | "url">("file");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [removing, setRemoving] = useState<Document | null>(null);
  useEffect(() => {
    if (removing) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [removing]);
  const load = useCallback(async () => {
    if (!user || !["ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      return;
    }
    try {
      const res = await fetchApi<{ data: Document[] }>("/documents");
      setDocuments(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load documents");
    } finally {
      setLoading(false);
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
    setSuccess("");
    try {
      const body = new FormData();
      if (mode === "file" && file) {
        body.append("file", file);
      } else {
        body.append("url", url);
      }
      await fetchApi("/documents/upload", { method: "POST", body });
      await load();
      setUrl("");
      setFile(null);
      if (fileInput.current) {
        fileInput.current.value = "";
      }
      setSuccess("Document added. We’ll update its status as it is processed.");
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
      setRemoving(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  const filtered = documents.filter((doc) =>
    doc.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <Workspace
      title="Knowledge base"
      description="Give your assistant the context it needs to give better answers."
      actions={
        <button
          className="btn-primary"
          onClick={() => {
            document
              .getElementById("upload-panel")
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
            fileInput.current?.focus();
          }}
        >
          <Plus size={16} />
          Add knowledge
        </button>
      }
      admin
    >
      <ErrorMessage error={error} />
      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300"
        >
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total sources", value: documents.length, icon: BookOpen },
          {
            label: "Ready to answer",
            value: documents.filter((d) => d.status === "INDEXED").length,
            icon: CheckCircle2,
          },
          {
            label: "Being processed",
            value: documents.filter((d) => ["PENDING", "PROCESSING"].includes(d.status)).length,
            icon: RefreshCw,
          },
        ].map(({ label, value, icon: Icon }) => (
          <div className="panel flex items-center gap-4 p-5" key={label}>
            <span className="icon-tile">
              <Icon size={20} />
            </span>
            <div>
              <p className="text-2xl font-semibold">{loading ? "—" : value}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>
      <form
        id="upload-panel"
        className="panel scroll-mt-24"
        onSubmit={(e) => {
          void upload(e);
        }}
      >
        <div className="panel-heading">
          <div>
            <h2 className="text-sm font-semibold">Build your source of truth</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add guides, policies, FAQs, or a public web page.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              disabled={busy}
              aria-pressed={mode === "file"}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${mode === "file" ? "bg-white text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}
              onClick={() => {
                setMode("file");
              }}
            >
              Upload file
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={mode === "url"}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${mode === "url" ? "bg-white text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}
              onClick={() => {
                setMode("url");
              }}
            >
              Import URL
            </button>
          </div>
        </div>
        <div className="p-5">
          {mode === "file" ? (
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center transition focus-within:ring-2 focus-within:ring-teal-500 hover:border-teal-500 hover:bg-teal-50/30 dark:border-slate-600 dark:bg-slate-800/50 dark:hover:bg-teal-950/30">
              <span className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-teal-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-teal-300">
                <UploadCloud size={24} />
              </span>
              <span className="text-sm font-medium">
                {file ? file.name : "Choose a file to add to your knowledge base"}
              </span>
              <span className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                PDF, DOCX, TXT, Markdown, or CSV · Up to 50 MB
              </span>
              <input
                ref={fileInput}
                aria-label="Document file"
                disabled={busy}
                type="file"
                className="sr-only"
                accept=".pdf,.docx,.txt,.md,.csv"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0] ?? null;
                  if (selectedFile && selectedFile.size > 50 * 1024 * 1024) {
                    setError("Please choose a file smaller than 50 MB.");
                    e.target.value = "";
                    setFile(null);
                  } else {
                    setFile(selectedFile);
                    setError("");
                  }
                }}
              />
            </label>
          ) : (
            <label className="field">
              <span className="flex items-center gap-2">
                <Globe size={15} />
                Public web page
              </span>
              <input
                aria-label="Public URL"
                disabled={busy}
                type="url"
                required
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                }}
                placeholder="https://example.com/help"
              />
              <span className="field-help">
                Choose a publicly accessible help article or documentation page.
              </span>
            </label>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">
              Scanned PDFs need searchable text before uploading. Sources become available after
              indexing.
            </p>
            <div className="flex items-center gap-2">
              {mode === "file" && file && (
                <button
                  type="button"
                  className="btn-ghost"
                  aria-label="Clear selected file"
                  onClick={() => {
                    setFile(null);
                    if (fileInput.current) {
                      fileInput.current.value = "";
                    }
                  }}
                >
                  <X size={15} />
                  Clear
                </button>
              )}
              <button disabled={busy || (mode === "file" ? !file : !url)} className="btn-primary">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}Upload
                and index
              </button>
            </div>
          </div>
        </div>
      </form>
      <section className="panel overflow-hidden">
        <div className="panel-heading">
          <h2 className="text-sm font-semibold">
            Your sources{" "}
            <span className="ml-2 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {documents.length}
            </span>
          </h2>
          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-3 text-slate-500 dark:text-slate-400"
            />
            <input
              aria-label="Search documents"
              placeholder="Search sources…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              style={{ paddingLeft: 34 }}
            />
          </div>
        </div>
        {loading ? (
          <LoadingState label="Loading knowledge sources…" />
        ) : !filtered.length ? (
          <EmptyState
            icon={<BookOpen size={25} />}
            title={search ? "No matching sources" : "Your knowledge starts here"}
            description={
              search
                ? "Try another name or clear your search."
                : "Add your first document above. Your assistant will use it to provide grounded answers."
            }
          />
        ) : (
          filtered.map((doc) => (
            <article key={doc.id} className="record-row">
              <span className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                <FileText size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-sm font-medium">{doc.title}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {doc.chunkCount} searchable sections
                </p>
                {doc.errorMessage && (
                  <p className="mt-2 break-words text-xs leading-5 text-red-600 dark:text-red-300">
                    {doc.errorMessage}
                  </p>
                )}
              </div>
              <StatusBadge status={doc.status} />
              <div className="flex gap-1">
                {doc.status === "FAILED" && (
                  <button
                    className="btn-ghost text-xs"
                    disabled={busy}
                    onClick={() => {
                      void action(doc.id, true);
                    }}
                  >
                    <RefreshCw size={14} />
                    Retry
                  </button>
                )}
                <button
                  className="btn-ghost px-2 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950 dark:hover:text-red-300"
                  title="Delete source"
                  aria-label={`Delete ${doc.title}`}
                  disabled={busy || ["PENDING", "PROCESSING"].includes(doc.status)}
                  onClick={() => {
                    setRemoving(doc);
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))
        )}
      </section>
      <dialog
        ref={dialog}
        onCancel={() => {
          setRemoving(null);
        }}
        aria-labelledby="delete-source-title"
        className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 p-6 text-slate-800 shadow-2xl backdrop:bg-slate-900/30 dark:border-slate-700 dark:text-slate-100"
      >
        <ErrorMessage error={error} />
        <h2 id="delete-source-title" className="text-lg font-semibold">
          Delete this source?
        </h2>
        <p className="my-4 break-words text-sm leading-6 text-slate-500 dark:text-slate-400">
          {removing?.title} will be removed from your knowledge base. Your assistant will no longer
          use it for answers.
        </p>
        <div className="flex justify-end gap-3">
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              setRemoving(null);
            }}
          >
            Keep source
          </button>
          <button
            className="btn-danger"
            disabled={busy}
            onClick={() => {
              if (removing) {
                void action(removing.id);
              }
            }}
          >
            Delete source
          </button>
        </div>
      </dialog>
    </Workspace>
  );
}
