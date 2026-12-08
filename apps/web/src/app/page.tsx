"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  MessageSquare,
  Plus,
  Sparkles,
  Ticket,
} from "lucide-react";
import { Workspace, ErrorMessage, StatusBadge } from "../components/workspace";
import { useAuthStore } from "../lib/store";
import { fetchApi } from "../lib/api";
interface TicketSummary {
  id: string;
  ticketNumber: number;
  title: string;
  status: string;
  priority: string;
}
interface DocumentSummary {
  id: string;
  title: string;
  status: string;
}
export default function Home(): React.ReactElement {
  const { user } = useAuthStore();
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [chats, setChats] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const admin = !!user && ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    setLoaded(false);
    setError("");
    void Promise.all([
      fetchApi<{ data: TicketSummary[] }>("/tickets"),
      fetchApi<{ data: { id: string }[] }>("/chats"),
      admin ? fetchApi<{ data: DocumentSummary[] }>("/documents") : Promise.resolve({ data: [] }),
    ])
      .then(([t, c, d]) => {
        if (active) {
          setTickets(t.data);
          setChats(c.data.length);
          setDocuments(d.data);
          setLoaded(true);
        }
      })
      .catch((e: unknown) => {
        if (active) {
          setError(e instanceof Error ? e.message : "Unable to load overview");
        }
      });
    return () => {
      active = false;
    };
  }, [user, admin]);
  const metrics = [
    {
      label: "Open tickets",
      value: tickets.filter((t) => !["CLOSED", "RESOLVED"].includes(t.status)).length,
      icon: Ticket,
      note: "Waiting for a little attention",
      color: "bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300",
    },
    {
      label: "Resolved tickets",
      value: tickets.filter((t) => ["CLOSED", "RESOLVED"].includes(t.status)).length,
      icon: CheckCircle2,
      note: "One less thing to worry about",
      color: "bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300",
    },
    {
      label: "Your conversations",
      value: chats ?? 0,
      icon: MessageSquare,
      note: "Answers, all in one place",
      color: "bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-300",
    },
    {
      label: admin ? "Knowledge sources" : "Awaiting your reply",
      value: admin
        ? documents.length
        : tickets.filter((t) => t.status === "WAITING_CUSTOMER").length,
      icon: admin ? BookOpen : Clock3,
      note: admin
        ? `${documents.filter((d) => d.status === "INDEXED").length} indexed and ready to use`
        : "Keep the conversation moving",
      color: "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-300",
    },
  ];
  return (
    <Workspace
      title={user ? `Welcome back, ${user.firstName}` : "Your support, beautifully organized"}
      description="A clear view of your workspace. A better day for your customers."
      actions={
        <Link href="/tickets?new=1" className="btn-primary">
          <Plus size={16} />
          Create ticket
        </Link>
      }
    >
      <ErrorMessage error={error} />
      <section className="relative overflow-hidden rounded-2xl border border-teal-200/60 bg-[#eaf6f2] p-6 sm:p-8 dark:border-teal-800/60 dark:bg-teal-950/40">
        <div className="relative z-10 max-w-lg">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/70 px-3 py-1 text-[11px] font-semibold text-teal-800 dark:border-teal-800 dark:bg-slate-900/70 dark:text-teal-300">
            <Sparkles size={12} /> A little intelligence. A lot of care.
          </span>
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-teal-950 sm:text-3xl dark:text-teal-300">
            Great support starts
            <br />
            with the right answer.
          </h2>
          <p className="mb-5 mt-3 max-w-sm text-sm leading-6 text-teal-900/65 dark:text-teal-200/90">
            Turn your team’s knowledge into helpful answers. Let AI handle the first question, and
            your people handle the rest.
          </p>
          <Link href="/chat" className="btn-primary">
            Start a conversation <ArrowRight size={16} />
          </Link>
        </div>
        <div
          aria-hidden="true"
          className="absolute -right-8 top-8 hidden h-64 w-80 rotate-[-9deg] sm:block lg:right-6 xl:right-16"
        >
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full border-[30px] border-teal-600/5" />
          <div className="absolute right-12 top-9 flex h-28 w-48 items-center gap-3 rounded-2xl border border-white bg-white/80 p-5 shadow-xl shadow-teal-900/5 dark:border-slate-700 dark:bg-slate-900/80">
            <div className="icon-tile">
              <MessageSquare size={25} />
            </div>
            <div className="space-y-2">
              <div className="h-2 w-20 rounded bg-teal-800/20" />
              <div className="h-2 w-14 rounded bg-teal-800/10" />
            </div>
          </div>
          <div className="absolute bottom-9 right-2 flex items-center gap-3 rounded-xl bg-teal-700 p-4 text-white shadow-xl shadow-teal-900/10">
            <CheckCircle2 size={22} />
            <span className="text-sm font-medium">Here to help.</span>
          </div>
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, note, color }) => (
          <article className="panel p-5" key={label}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
              <span className={`rounded-lg p-2 ${color}`}>
                <Icon size={16} />
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">{loaded ? value : "—"}</p>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {loaded ? note : "Loading workspace data…"}
            </p>
          </article>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="text-sm font-semibold">Recent tickets</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                The conversations that need your care.
              </p>
            </div>
            <Link href="/tickets" className="btn-ghost text-xs">
              View all <ArrowUpRight size={14} />
            </Link>
          </div>
          {!tickets.length ? (
            <div className="flex flex-col items-center p-12 text-center">
              <span className="icon-tile mb-4 bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Ticket size={23} />
              </span>
              <p className="text-sm font-medium">
                {loaded ? "A fresh start for your support queue" : "Getting your tickets ready"}
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {loaded
                  ? "New tickets and AI handoffs will appear here."
                  : "Your latest conversations will appear here."}
              </p>
            </div>
          ) : (
            tickets.slice(0, 5).map((t) => (
              <Link
                key={t.id}
                href={`/tickets?id=${t.id}`}
                className="record-row flex-nowrap hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="hidden rounded-lg border p-2 text-slate-500 sm:block dark:text-slate-400">
                  <Ticket size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    #{t.ticketNumber} · {t.priority.toLowerCase()} priority
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </Link>
            ))
          )}
        </section>
        <section className="panel p-5">
          <div className="mb-5 flex items-center gap-2">
            <BookOpen size={17} className="text-teal-600 dark:text-teal-300" />
            <h2 className="text-sm font-semibold">Make yourself at home</h2>
          </div>
          {[
            {
              n: "01",
              title: admin ? "Give your assistant some context" : "Find the answer you need",
              text: admin
                ? "Add the guides and FAQs your customers need."
                : "Ask a question grounded in your team's knowledge.",
              href: admin ? "/knowledge" : "/chat",
            },
            {
              n: "02",
              title: "Let’s start a conversation",
              text: "Ask a question, or bring a human into the loop.",
              href: "/chat",
            },
            {
              n: "03",
              title: admin ? "Bring your team together" : "Keep track of your requests",
              text: admin
                ? "Invite the people who make great support happen."
                : "See updates and reply to your support tickets.",
              href: admin ? "/settings" : "/tickets",
            },
          ].map((item) => (
            <Link
              key={item.n}
              href={item.href}
              className="group flex gap-3 border-b border-slate-100 py-4 last:border-b-0 dark:border-slate-800"
            >
              <span className="pt-0.5 font-mono text-xs text-teal-600 dark:text-teal-300">
                {item.n}
              </span>
              <div className="flex-1">
                <p className="text-xs font-semibold group-hover:text-teal-700 dark:text-teal-300">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {item.text}
                </p>
              </div>
              <ArrowUpRight
                size={14}
                className="mt-1 text-slate-300 group-hover:text-teal-700 dark:text-teal-300"
              />
            </Link>
          ))}
        </section>
      </div>
      <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
        Built around your knowledge. Designed around your customers.
      </p>
    </Workspace>
  );
}
