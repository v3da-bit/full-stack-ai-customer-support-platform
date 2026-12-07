import Link from "next/link";
export default function Home(): React.ReactElement {
  return (
    <main className="mx-auto max-w-4xl space-y-8 p-8 py-20">
      <h1 className="text-4xl font-bold">Support answers from your own knowledge base</h1>
      <p className="text-lg text-slate-300">
        Upload your documentation, ask questions with source citations, and hand off unresolved
        conversations to your support team.
      </p>
      <div className="flex gap-4">
        <Link className="rounded bg-indigo-600 px-5 py-3" href="/login">
          Create a workspace or sign in
        </Link>
        <Link className="rounded border px-5 py-3" href="/chat">
          Open support chat
        </Link>
      </div>
      <ol className="list-inside list-decimal space-y-4">
        <li>Create your organization and add team members.</li>
        <li>Upload PDF, DOCX, Markdown, TXT, CSV, or a public web page.</li>
        <li>Wait for indexing, then ask questions or request a human agent.</li>
      </ol>
    </main>
  );
}
