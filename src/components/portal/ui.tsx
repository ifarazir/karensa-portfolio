import Link from "next/link";
import { Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/portal/access";
import { fmtNum, fmtSize } from "@/lib/portal/format";

type Tone = "neutral" | "blue" | "amber" | "green" | "red" | "violet" | "muted";

const TONES: Record<Tone, string> = {
  neutral: "bg-secondary text-foreground",
  muted: "bg-secondary text-muted-foreground",
  blue: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
  amber: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
  green: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200",
  red: "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200",
  violet: "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-200",
};

export const REQUEST_TONE: Record<string, Tone> = {
  submitted: "neutral",
  in_review: "blue",
  needs_info: "amber",
  converted: "green",
  rejected: "red",
  withdrawn: "muted",
};

export const TASK_TONE: Record<string, Tone> = {
  todo: "neutral",
  in_progress: "blue",
  ready_for_test: "violet",
  done: "green",
  on_hold: "amber",
};

export const PRIORITY_TONE: Record<string, Tone> = {
  low: "muted",
  normal: "neutral",
  high: "amber",
  urgent: "red",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Ref({ prefix, n, locale }: { prefix: "R" | "T"; n: number; locale: Locale }) {
  return (
    <span className="font-mono text-xs text-muted-foreground" dir="ltr">
      {prefix}-{fmtNum(n, locale)}
    </span>
  );
}

export function PageHeader({
  title,
  lead,
  eyebrow,
  actions,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-sm text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">{lead}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold">{children}</h2>
      {aside}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function FileList({
  files,
  locale,
}: {
  files: { id: string; fileName: string; size: number }[];
  locale: Locale;
}) {
  if (files.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={`/api/portal/files/${f.id}`}
            target="_blank"
            rel="noopener"
            className="inline-flex max-w-[16rem] items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs hover:bg-secondary"
          >
            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate" dir="auto">{f.fileName}</span>
            <span className="shrink-0 text-muted-foreground">{fmtSize(f.size, locale)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-secondary/60 sm:flex-row sm:items-center sm:gap-4"
    >
      {children}
    </Link>
  );
}

export function List({ children }: { children: React.ReactNode }) {
  return <div className="p-card divide-y divide-border overflow-hidden">{children}</div>;
}
