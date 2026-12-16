import { Folder, Paperclip } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge as UIBadge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/portal/access";
import { fmtNum, fmtSize } from "@/lib/portal/format";

export type Tone = "neutral" | "blue" | "amber" | "green" | "red" | "violet" | "muted";

const DOTS: Record<Tone, string> = {
  neutral: "bg-foreground/60",
  muted: "bg-muted-foreground/40",
  blue: "bg-sky-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  violet: "bg-violet-500",
};

export const REQUEST_TONE: Record<string, Tone> = {
  submitted: "neutral",
  in_review: "blue",
  needs_info: "amber",
  converted: "green",
  rejected: "red",
  withdrawn: "muted",
  merged: "violet",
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

/** Outline badge with a colored status dot, as in the shadcn dashboard tables. */
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <UIBadge
      variant="outline"
      className={cn(
        "shrink-0 gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 font-medium text-foreground/80",
        tone === "muted" && "text-muted-foreground",
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", DOTS[tone])} aria-hidden />
      {children}
    </UIBadge>
  );
}

export function Ref({ prefix, n, locale, className }: { prefix: "R" | "T"; n: number; locale: Locale; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap font-mono text-xs text-muted-foreground", className)} dir="ltr">
      {prefix}-{fmtNum(n, locale)}
    </span>
  );
}

/** Title block at the top of a page's content. */
export function PageHeader({
  title,
  description,
  badges,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 space-y-1.5">
        <h1 className="text-2xl font-bold leading-snug tracking-tight" dir="auto">{title}</h1>
        {description && <p className="max-w-2xl text-sm leading-7 text-muted-foreground">{description}</p>}
        {badges && <div className="flex flex-wrap items-center gap-2 pt-1">{badges}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon?: LucideIcon;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && (
        <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-muted">
          <Icon className="size-5 text-muted-foreground" aria-hidden />
        </div>
      )}
      {title && <p className="text-sm font-medium">{title}</p>}
      {children && <p className="max-w-sm text-sm leading-6 text-muted-foreground">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Label + control + hint, the standard form row. */
export function Field({
  label,
  htmlFor,
  optional,
  hint,
  action,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  optional?: string;
  hint?: React.ReactNode;
  /** A small control at the end of the label row, such as an AI helper. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)}>
      {action ? (
        <div className="flex min-h-8 items-center justify-between gap-2">
          <Label htmlFor={htmlFor}>
            {label}
            {optional && <span className="ms-1 font-normal text-muted-foreground">({optional})</span>}
          </Label>
          {action}
        </div>
      ) : (
        <Label htmlFor={htmlFor}>
          {label}
          {optional && <span className="ms-1 font-normal text-muted-foreground">({optional})</span>}
        </Label>
      )}
      {children}
      {hint && <p className="text-xs leading-5 text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Two-column label/value row used in "Details" cards. */
export function DetailRow({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-end font-medium">{children}</dd>
    </div>
  );
}

const IMAGE_MIME = /^image\/(png|jpe?g|gif|webp|avif)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif)$/i;

type ListedFile = { id: string; fileName: string; size: number; mimeType?: string | null };

/** Image formats the file route serves inline, so they can show as thumbnails. */
export function isImageFile(f: ListedFile) {
  return f.mimeType ? IMAGE_MIME.test(f.mimeType) : IMAGE_EXT.test(f.fileName);
}

/** Attachments: images as thumbnails that open in the lightbox, other files as chips. */
export function FileList({ files, locale }: { files: ListedFile[]; locale: Locale }) {
  if (files.length === 0) return null;
  const images = files.filter(isImageFile);
  const others = files.filter((f) => !isImageFile(f));
  return (
    <div className="space-y-2" data-lightbox-group>
      {images.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {images.map((f) => (
            <li key={f.id}>
              <a
                href={`/api/portal/files/${f.id}`}
                target="_blank"
                rel="noopener"
                data-lightbox={f.fileName}
                title={`${f.fileName} · ${fmtSize(f.size, locale)}`}
                className="group block size-20 overflow-hidden rounded-md border bg-muted shadow-sm transition-shadow hover:ring-2 hover:ring-ring/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-24"
              >
                {/* Served from an authenticated route, so it skips next/image optimisation. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/portal/files/${f.id}`}
                  alt={f.fileName}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {others.map((f) => (
            <li key={f.id}>
              <a
                href={`/api/portal/files/${f.id}`}
                target="_blank"
                rel="noopener"
                className="inline-flex h-8 max-w-[18rem] items-center gap-2 rounded-md border bg-background px-2.5 text-xs shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate" dir="auto">{f.fileName}</span>
                <span className="shrink-0 text-muted-foreground">{fmtSize(f.size, locale)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Small count pill for tab labels. */
export function Count({ n, locale }: { n: number; locale: Locale }) {
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted-foreground/15 px-1.5 text-xs tabular-nums">
      {fmtNum(n, locale)}
    </span>
  );
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  // Persian letters joined into "two initials" read as a word, so use one.
  if (!/^[A-Za-z]/.test(parts[0])) return parts[0][0];
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** A brand's logo, or its initial on a tile when there is no logo. */
export function BrandMark({
  name,
  logo,
  className,
}: {
  name: string;
  logo: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-sm font-semibold text-muted-foreground",
        logo && "bg-white",
        className,
      )}
      aria-hidden
    >
      {logo ? (
        // Served from an authenticated route, so it skips next/image optimisation.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="size-full object-contain p-1" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** A project's icon, or a folder when it has none. */
export function ProjectMark({ icon, className }: { icon: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground",
        icon && "bg-white",
        className,
      )}
      aria-hidden
    >
      {icon ? (
        // Served from an authenticated route, so it skips next/image optimisation.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" className="size-full object-contain p-1" />
      ) : (
        <Folder className="size-[45%]" />
      )}
    </span>
  );
}
