import { getTranslations } from "next-intl/server";
import type { Locale } from "@/lib/portal/access";
import { fmtDate } from "@/lib/portal/format";
import type { RequestRow, TaskRow } from "@/lib/portal/queries";
import { Badge, Empty, List, PRIORITY_TONE, Ref, REQUEST_TONE, RowLink, TASK_TONE } from "./ui";

export async function RequestRows({
  rows,
  locale,
  team,
  showProject = false,
  emptyText,
}: {
  rows: RequestRow[];
  locale: Locale;
  team: boolean;
  showProject?: boolean;
  emptyText: string;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <List>
      {rows.map((r) => (
        <RowLink key={r.id} href={`/${locale}/portal/requests/${r.id}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Ref prefix="R" n={r.number} locale={locale} />
              <span className="truncate font-medium">{r.title}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>{t(`requestType.${r.type}`)}</span>
              {showProject && <span>{r.projectName}</span>}
              {team && <span>{r.assigneeName ?? t("common.unassigned")}</span>}
              <span>{fmtDate(r.updatedAt, locale)}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {(r.priority === "high" || r.priority === "urgent") && (
              <Badge tone={PRIORITY_TONE[r.priority]}>{t(`priority.${r.priority}`)}</Badge>
            )}
            <Badge tone={REQUEST_TONE[r.status]}>
              {team && r.status === "needs_info" ? t("requestStatusTeam.needs_info") : t(`requestStatus.${r.status}`)}
            </Badge>
          </div>
        </RowLink>
      ))}
    </List>
  );
}

export async function TaskRows({
  rows,
  locale,
  showProject = false,
  emptyText,
}: {
  rows: TaskRow[];
  locale: Locale;
  showProject?: boolean;
  emptyText: string;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <List>
      {rows.map((r) => (
        <RowLink key={r.id} href={`/${locale}/portal/tasks/${r.id}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Ref prefix="T" n={r.number} locale={locale} />
              <span className="truncate font-medium">{r.title}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {showProject && <span>{r.projectName}</span>}
              <span>{r.assigneeName ?? t("common.unassigned")}</span>
              {r.dueDate && (
                <span>
                  {t("task.dueDate")}: {fmtDate(r.dueDate, locale)}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {(r.priority === "high" || r.priority === "urgent") && (
              <Badge tone={PRIORITY_TONE[r.priority]}>{t(`priority.${r.priority}`)}</Badge>
            )}
            <Badge tone={TASK_TONE[r.status]}>{t(`taskStatus.${r.status}`)}</Badge>
          </div>
        </RowLink>
      ))}
    </List>
  );
}
