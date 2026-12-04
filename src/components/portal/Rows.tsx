import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Inbox, ListChecks } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Locale } from "@/lib/portal/access";
import { fmtDate } from "@/lib/portal/format";
import type { RequestRow, TaskRow } from "@/lib/portal/queries";
import { cn } from "@/lib/utils";
import { Badge, Empty, PRIORITY_TONE, Ref, REQUEST_TONE, TASK_TONE } from "./ui";

/** Bordered table frame, as in the shadcn dashboard example. */
function Frame({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-lg border bg-card">{children}</div>;
}

// The title link stretches over the whole row, so the row is clickable but
// stays a real link (middle-click, keyboard, screen readers).
const rowClass = "relative cursor-pointer";
const stretch = "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring";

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
  if (rows.length === 0) return <Empty icon={Inbox}>{emptyText}</Empty>;
  return (
    <Frame>
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-20 ps-4">{t("common.number")}</TableHead>
            <TableHead>{t("request.title")}</TableHead>
            {showProject && <TableHead className="hidden md:table-cell">{t("request.project")}</TableHead>}
            {team && <TableHead className="hidden lg:table-cell">{t("request.assignee")}</TableHead>}
            <TableHead>{t("common.status")}</TableHead>
            <TableHead className="hidden pe-4 sm:table-cell">{t("common.updated")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} className={rowClass}>
              <TableCell className="ps-4 align-top sm:align-middle">
                <Ref prefix="R" n={r.number} locale={locale} />
              </TableCell>
              <TableCell className="max-w-0 w-full">
                <Link href={`/${locale}/portal/requests/${r.id}`} className={cn("block truncate font-medium", stretch)} dir="auto">
                  {r.title}
                </Link>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{t(`requestType.${r.type}`)}</span>
                  {(r.priority === "high" || r.priority === "urgent") && (
                    <Badge tone={PRIORITY_TONE[r.priority]} className="px-1.5 py-0 text-[11px]">
                      {t(`priority.${r.priority}`)}
                    </Badge>
                  )}
                  {showProject && <span className="truncate md:hidden">· {r.projectName}</span>}
                </div>
              </TableCell>
              {showProject && (
                <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{r.projectName}</TableCell>
              )}
              {team && (
                <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                  {r.assigneeName ?? t("common.unassigned")}
                </TableCell>
              )}
              <TableCell className="align-top sm:align-middle">
                <Badge tone={REQUEST_TONE[r.status]}>
                  {team && r.status === "needs_info" ? t("requestStatusTeam.needs_info") : t(`requestStatus.${r.status}`)}
                </Badge>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap pe-4 text-muted-foreground sm:table-cell">
                {fmtDate(r.updatedAt, locale)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Frame>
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
  if (rows.length === 0) return <Empty icon={ListChecks}>{emptyText}</Empty>;
  return (
    <Frame>
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-20 ps-4">{t("common.number")}</TableHead>
            <TableHead>{t("task.title")}</TableHead>
            {showProject && <TableHead className="hidden md:table-cell">{t("request.project")}</TableHead>}
            <TableHead className="hidden lg:table-cell">{t("task.assignee")}</TableHead>
            <TableHead className="hidden lg:table-cell">{t("task.dueDate")}</TableHead>
            <TableHead className="pe-4">{t("common.status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} className={rowClass}>
              <TableCell className="ps-4 align-top sm:align-middle">
                <Ref prefix="T" n={r.number} locale={locale} />
              </TableCell>
              <TableCell className="max-w-0 w-full">
                <Link href={`/${locale}/portal/tasks/${r.id}`} className={cn("block truncate font-medium", stretch)} dir="auto">
                  {r.title}
                </Link>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  {(r.priority === "high" || r.priority === "urgent") && (
                    <Badge tone={PRIORITY_TONE[r.priority]} className="px-1.5 py-0 text-[11px]">
                      {t(`priority.${r.priority}`)}
                    </Badge>
                  )}
                  <span className="truncate lg:hidden">{r.assigneeName ?? t("common.unassigned")}</span>
                  {showProject && <span className="truncate md:hidden">· {r.projectName}</span>}
                </div>
              </TableCell>
              {showProject && (
                <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{r.projectName}</TableCell>
              )}
              <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                {r.assigneeName ?? t("common.unassigned")}
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                {r.dueDate ? fmtDate(r.dueDate, locale) : "—"}
              </TableCell>
              <TableCell className="pe-4 align-top sm:align-middle">
                <Badge tone={TASK_TONE[r.status]}>{t(`taskStatus.${r.status}`)}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Frame>
  );
}
