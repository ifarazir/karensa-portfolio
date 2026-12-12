import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  ArrowRightLeft,
  GitMerge,
  Pencil,
  CircleHelp,
  CircleCheck,
  CirclePlus,
  ListPlus,
  Lock,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Locale } from "@/lib/portal/access";
import type { FieldChange } from "@/lib/portal/db/schema";
import { changedHunks, diffLines } from "@/lib/portal/diff";
import { fmtDate, fmtNum, isolate } from "@/lib/portal/format";
import { richTextToPlain } from "@/lib/portal/richtext";
import type { TimelineItem } from "@/lib/portal/queries";
import { cn } from "@/lib/utils";
import RichText from "./RichText";
import { Badge, FileList, initials } from "./ui";

const EVENT_ICON: Record<string, LucideIcon> = {
  created: CirclePlus,
  status: ArrowRightLeft,
  assigned: UserRound,
  round_sent: CircleHelp,
  round_answered: CircleCheck,
  converted: ListPlus,
  approved: CircleCheck,
};

type T = Awaited<ReturnType<typeof getTranslations<"portal">>>;

/** What an edit changed: old and new value per field, and the description's changed lines. */
async function Changes({ changes, t }: { changes: FieldChange[]; t: T }) {
  const value = (c: FieldChange, v: string) =>
    c.field === "type" ? t(`requestType.${v}`) : c.field === "priority" ? t(`priority.${v}`) : v;
  return (
    <div className="mt-2 space-y-2">
      {changes.map((c) => {
        if (c.field !== "description") {
          return (
            <p key={c.field} className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-6">
              <span className="text-muted-foreground">{t(`request.${c.field}`)}:</span>
              <del className="text-muted-foreground decoration-red-500/60" dir="auto">{value(c, c.from)}</del>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
              <ins className="font-medium no-underline" dir="auto">{value(c, c.to)}</ins>
            </p>
          );
        }
        const hunks = changedHunks(diffLines(richTextToPlain(c.from), richTextToPlain(c.to)));
        return (
          <div key={c.field} className="space-y-1.5">
            <p className="text-muted-foreground">{t("timeline.descriptionChanged")}</p>
            {hunks.length > 0 && (
              <div className="overflow-hidden rounded-md border text-[13px] leading-6">
                {hunks.map((h, i) =>
                  h === null ? (
                    <div key={i} className="px-3 text-muted-foreground" aria-hidden>{t("timeline.unchanged")}</div>
                  ) : (
                    <div
                      key={i}
                      className={cn(
                        "flex gap-2 whitespace-pre-wrap px-3 py-0.5",
                        h.kind === "add" && "bg-emerald-50 dark:bg-emerald-400/10",
                        h.kind === "del" && "bg-red-50 text-muted-foreground line-through decoration-red-500/50 dark:bg-red-400/10",
                        h.kind === "same" && "text-muted-foreground",
                      )}
                    >
                      <span className="w-3 shrink-0 select-none font-mono" aria-hidden>
                        {h.kind === "add" ? "+" : h.kind === "del" ? "−" : ""}
                      </span>
                      {h.kind !== "same" && (
                        <span className="sr-only">{t(h.kind === "add" ? "timeline.added" : "timeline.removed")}: </span>
                      )}
                      <span className="min-w-0" dir="auto">{h.text}</span>
                    </div>
                  ),
                )}
              </div>
            )}
            <details className="group rounded-md border px-3 py-2">
              <summary className="cursor-pointer text-muted-foreground">{t("timeline.previousDescription")}</summary>
              <div className="mt-2 border-t pt-2">
                <RichText value={c.from} />
              </div>
            </details>
          </div>
        );
      })}
    </div>
  );
}

/** Activity feed: comments as message cards, other events as one-line entries on a rail. */
export default async function Timeline({
  items,
  locale,
  kind,
}: {
  items: TimelineItem[];
  locale: Locale;
  kind: "request" | "task";
}) {
  const t = await getTranslations({ locale, namespace: "portal" });

  // A task's timeline also holds the events of the request it was made from;
  // those read as request events.
  const onTask = (e: TimelineItem) => kind === "task" && !e.requestId;
  const statusLabel = (e: TimelineItem, to?: string) => {
    if (!to) return "";
    return onTask(e) ? t(`taskStatus.${to}`) : t(`requestStatus.${to}`);
  };

  return (
    <ol className="relative space-y-5 before:absolute before:inset-y-2 before:start-4 before:w-px before:bg-border">
      {items.map((e) => {
        const display = e.actor?.name ?? t("timeline.someone");
        const name = isolate(display);
        const fromTeam = e.actor ? e.actor.role !== "client" : false;
        const date = fmtDate(e.createdAt, locale, true);

        if (e.kind === "changes_requested") {
          return (
            <li key={e.id} className="relative flex gap-3">
              <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-amber-300/70 bg-amber-50 ring-4 ring-card dark:border-amber-400/30 dark:bg-amber-950">
                <Wrench className="size-3.5 text-amber-700 dark:text-amber-300" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 rounded-lg border border-amber-300/70 bg-background p-3.5 dark:border-amber-400/30">
                <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-semibold">{t("timeline.changes_requested", { name })}</span>
                  <time className="ms-auto text-xs text-muted-foreground">{date}</time>
                </div>
                {e.body && <RichText value={e.body} />}
                {e.files.length > 0 && (
                  <div className="mt-3">
                    <FileList files={e.files} locale={locale} />
                  </div>
                )}
              </div>
            </li>
          );
        }

        if (e.kind === "comment") {
          return (
            <li key={e.id} className="relative flex gap-3">
              <Avatar className="relative z-10 size-8 shrink-0 rounded-full ring-4 ring-card">
                <AvatarFallback
                  className={cn("text-xs font-semibold", fromTeam && "bg-primary text-primary-foreground")}
                >
                  {initials(display)}
                </AvatarFallback>
              </Avatar>
              <div
                className={cn(
                  "min-w-0 flex-1 rounded-lg border p-3.5",
                  e.internal
                    ? "border-amber-300/70 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-400/5"
                    : "bg-background",
                )}
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-semibold">{display}</span>
                  {fromTeam && <span className="text-xs text-muted-foreground">· {t("common.karensa")}</span>}
                  {e.internal && (
                    <Badge tone="amber" className="py-0">
                      <Lock className="size-3" aria-hidden />
                      {t("timeline.internal")}
                    </Badge>
                  )}
                  <time className="ms-auto text-xs text-muted-foreground">{date}</time>
                </div>
                {e.body && <p className="whitespace-pre-wrap text-sm leading-7" dir="auto">{e.body}</p>}
                {e.files.length > 0 && (
                  <div className="mt-3">
                    <FileList files={e.files} locale={locale} />
                  </div>
                )}
              </div>
            </li>
          );
        }

        if (e.kind === "edited" || e.kind === "merged_in" || e.kind === "merged") {
          const Icon = e.kind === "edited" ? Pencil : GitMerge;
          const ref = `R-${fmtNum(e.meta?.requestNumber ?? 0, locale)}`;
          const link = (chunks: React.ReactNode) =>
            e.meta?.requestId ? (
              <Link
                href={`/${locale}/portal/requests/${e.meta.requestId}`}
                className="font-medium underline underline-offset-4"
                dir="ltr"
              >
                {chunks}
              </Link>
            ) : (
              <span dir="ltr">{chunks}</span>
            );
          return (
            <li key={e.id} className="relative flex gap-3 text-sm">
              <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-card ring-4 ring-card">
                <Icon className="size-3.5 text-muted-foreground" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 pt-1.5">
                <p className="leading-6">
                  <span>
                    {e.kind === "edited"
                      ? t("timeline.edited", { name })
                      : t.rich(e.kind === "merged_in" ? "timeline.merged_in" : "timeline.merged", { name, ref, link })}
                  </span>
                  <time className="ms-2 text-xs text-muted-foreground">{date}</time>
                </p>
                {e.kind !== "edited" && e.meta?.requestTitle && (
                  <p className="text-muted-foreground" dir="auto">«{e.meta.requestTitle}»</p>
                )}
                {e.meta?.changes && e.meta.changes.length > 0 && <Changes changes={e.meta.changes} t={t} />}
                {e.body && (
                  <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 leading-7" dir="auto">
                    <span className="font-medium">{t("timeline.reason")}: </span>
                    {e.body}
                  </p>
                )}
              </div>
            </li>
          );
        }

        let text: string;
        switch (e.kind) {
          case "created":
            text = onTask(e) ? t("timeline.createdTask", { name }) : t("timeline.created", { name });
            break;
          case "status":
            text = t("timeline.status", { name, to: isolate(statusLabel(e, e.meta?.to)) });
            break;
          case "assigned":
            text = e.assignee
              ? t("timeline.assigned", { name, assignee: isolate(e.assignee.name) })
              : t("timeline.unassigned", { name });
            break;
          case "round_sent":
            text = t("timeline.round_sent", { name });
            break;
          case "round_answered":
            text = t("timeline.round_answered", { name });
            break;
          case "approved":
            text = t("timeline.approved", { name });
            break;
          case "converted":
            text = t("timeline.converted", { name, task: `T-${fmtNum(e.meta?.taskNumber ?? 0, locale)}` });
            break;
          default:
            text = name;
        }
        const Icon = EVENT_ICON[e.kind] ?? ArrowRightLeft;

        return (
          <li key={e.id} className="relative flex gap-3 text-sm">
            <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-card ring-4 ring-card">
              <Icon className="size-3.5 text-muted-foreground" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 pt-1.5">
              <p className="leading-6">
                <span>{text}</span>
                <time className="ms-2 text-xs text-muted-foreground">{date}</time>
              </p>
              {e.body && <RichText value={e.body} className="mt-2 rounded-md bg-muted px-3 py-2" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
