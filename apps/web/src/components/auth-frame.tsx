import { BookOpen, CheckCircle2, MessageSquare, Sparkles } from "lucide-react";
export function AuthFrame({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="mx-auto grid min-h-[calc(100dvh-72px)] max-w-6xl items-center gap-12 p-5 sm:p-10 xl:grid-cols-2 xl:p-14">
      <section className="hidden max-w-md xl:block">
        <span className="icon-tile mb-8 h-14 w-14">
          <Sparkles size={27} />
        </span>
        <p className="eyebrow mb-4 text-teal-700 dark:text-teal-300">A workspace that cares</p>
        <p className="text-4xl font-semibold leading-[1.2] tracking-tight">
          Less searching.
          <br />
          More <span className="text-teal-700 dark:text-teal-300">helping.</span>
        </p>
        <p className="mb-9 mt-5 text-sm leading-7 text-slate-500 dark:text-slate-400">
          Bring your knowledge, conversations, and people together. Give every customer a thoughtful
          answer.
        </p>
        <div className="space-y-5">
          {[
            { icon: BookOpen, text: "Answers grounded in your own knowledge" },
            { icon: MessageSquare, text: "A smooth handoff from AI to your team" },
            { icon: CheckCircle2, text: "Every conversation in the right hands" },
          ].map(({ icon: Icon, text }) => (
            <p
              key={text}
              className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              <Icon size={17} className="text-teal-600 dark:text-teal-300" />
              {text}
            </p>
          ))}
        </div>
        <div className="mt-12 h-px w-20 bg-teal-200 dark:bg-teal-800" />
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Good support makes all the difference.
        </p>
      </section>
      <div className="mx-auto w-full max-w-md">
        {children}
        <p className="mt-6 text-center text-[11px] text-slate-500 dark:text-slate-400">
          NexusAI · A better place for customer conversations
        </p>
      </div>
    </div>
  );
}
