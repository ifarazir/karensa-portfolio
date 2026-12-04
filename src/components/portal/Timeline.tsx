import { getTranslations } from "next-intl/server";
import { Lock } from "lucide-react";
import type { Locale } from "@/lib/portal/access";
import { fmtDate, fmtNum } from "@/lib/portal/format";
import type { TimelineItem } from "@/lib/portal/queries";
import { cn } from "@/lib/utils";
import { Badge, FileList } from "./ui";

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

  const statusLabel = (to?: string) => {
    if (!to) return "";
    return kind === "task" ? t(`taskStatus.${to}`) : t(`requestStatus.${to}`);
  };

  return (
    <ol className="space-y-4">
      {items.map((e) => {
        const name = e.actor?.name ?? t("timeline.someone");
        const fromTeam = e.actor ? e.actor.role !== "client" : false;
        const date = fmtDate(e.createdAt, locale, true);

        if (e.kind === "comment") {
          return (
            <li
              key={e.id}
              className={cn(
                "rounded-xl border p-4",
                e.internal
                  ? "border-amber-300/70 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-400/5"
                  : "border-border bg-card",
              )}
            >
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{name}</span>
                {fromTeam && <Badge tone="violet">{t("common.karensa")}</Badge>}
                {e.internal && (
                  <Badge tone="amber">
                    <Lock className="me-1 size-3" aria-hidden />
                    {t("timeline.internal")}
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">{date}</span>
              </div>
              {e.body && <p className="whitespace-pre-wrap text-sm leading-7" dir="auto">{e.body}</p>}
              {e.files.length > 0 && (
                <div className="mt-3">
                  <FileList files={e.files} locale={locale} />
                </div>
              )}
            </li>
          );
        }

        let text: string;
        switch (e.kind) {
          case "created":
            text = kind === "task" ? t("timeline.createdTask", { name }) : t("timeline.created", { name });
            break;
          case "status":
            text = t("timeline.status", { name, to: statusLabel(e.meta?.to) });
            break;
          case "assigned":
            text = e.assignee
              ? t("timeline.assigned", { name, assignee: e.assignee.name })
              : t("timeline.unassigned", { name });
            break;
          case "round_sent":
            text = t("timeline.round_sent", { name });
            break;
          case "round_answered":
            text = t("timeline.round_answered", { name });
            break;
          case "converted":
            text = t("timeline.converted", { name, task: `T-${fmtNum(e.meta?.taskNumber ?? 0, locale)}` });
            break;
          default:
            text = name;
        }

        return (
          <li key={e.id} className="flex gap-3 ps-1 text-sm">
            <span className="mt-2 size-2 shrink-0 rounded-full bg-muted-foreground/50" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground">
                <span className="text-foreground">{text}</span>
                <span className="ms-2 text-xs">{date}</span>
              </p>
              {e.body && (
                <p className="mt-2 whitespace-pre-wrap rounded-lg bg-secondary px-3 py-2 leading-7 text-foreground" dir="auto">
                  {e.body}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
