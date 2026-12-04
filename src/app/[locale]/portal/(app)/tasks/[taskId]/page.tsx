import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import CommentForm from "@/components/portal/CommentForm";
import SubmitButton from "@/components/portal/SubmitButton";
import Timeline from "@/components/portal/Timeline";
import { Badge, FileList, PRIORITY_TONE, Ref, SectionTitle, TASK_TONE } from "@/components/portal/ui";
import { asLocale, assignableUsers, isTeam, requireProjectView, requireUser } from "@/lib/portal/access";
import { assignTask, updateTaskDetails, updateTaskStatus } from "@/lib/portal/actions/tasks";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, TASK_STATUSES } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum, toDateInput } from "@/lib/portal/format";
import { UUID_RE } from "@/lib/portal/form";
import { directFiles, timeline, userNames } from "@/lib/portal/queries";
import { cn } from "@/lib/utils";

export default async function TaskPage({ params }: { params: Promise<{ locale: string; taskId: string }> }) {
  const { locale: l, taskId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(taskId)) notFound();
  const user = await requireUser(locale);
  const [task] = await db.select().from(schema.task).where(eq(schema.task.id, taskId));
  if (!task) notFound();
  const access = await requireProjectView(user, task.projectId);
  const team = isTeam(user);
  const manage = access.canManage;

  const [[project], files, events, names, people, [req]] = await Promise.all([
    db.select().from(schema.project).where(eq(schema.project.id, task.projectId)),
    directFiles({ taskId }),
    timeline({ taskId }, team),
    userNames([task.assigneeId]),
    manage ? assignableUsers(task.projectId) : Promise.resolve([]),
    task.requestId
      ? db.select().from(schema.request).where(eq(schema.request.id, task.requestId))
      : Promise.resolve([]),
  ]);
  const t = await getTranslations({ locale, namespace: "portal" });
  const stepIndex = TASK_STATUSES.indexOf(task.status);
  const flow = TASK_STATUSES.filter((s) => s !== "on_hold");

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        <header>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={`/${locale}/portal/projects/${project.id}?tab=tasks`} className="hover:text-foreground">
              {project.name}
            </Link>
            <span aria-hidden>/</span>
            <Ref prefix="T" n={task.number} locale={locale} />
          </div>
          <h1 className="text-2xl font-bold leading-snug sm:text-3xl" dir="auto">{task.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={TASK_TONE[task.status]}>{t(`taskStatus.${task.status}`)}</Badge>
            <Badge tone={PRIORITY_TONE[task.priority]}>{t(`priority.${task.priority}`)}</Badge>
          </div>
        </header>

        {/* Progress through the workflow */}
        <ol className="grid grid-cols-4 gap-1.5" aria-label={t("task.status")}>
          {flow.map((s) => {
            const i = TASK_STATUSES.indexOf(s);
            const reached = task.status !== "on_hold" && i <= stepIndex;
            const current = s === task.status;
            return (
              <li key={s} aria-current={current ? "step" : undefined}>
                <div className={cn("h-1.5 rounded-full", reached ? "bg-foreground" : "bg-border")} />
                <div className={cn("mt-2 text-xs", current ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {t(`taskStatus.${s}`)}
                </div>
              </li>
            );
          })}
        </ol>

        {(task.description || files.length > 0) && (
          <section className="p-card p-5">
            {task.description && <p className="whitespace-pre-wrap text-sm leading-8" dir="auto">{task.description}</p>}
            {files.length > 0 && (
              <div className={cn(task.description && "mt-4 border-t border-border pt-4")}>
                <FileList files={files} locale={locale} />
              </div>
            )}
          </section>
        )}

        <section>
          <SectionTitle>{t("timeline.title")}</SectionTitle>
          <div className="space-y-5">
            <Timeline items={events} locale={locale} kind="task" />
            <CommentForm kind="task" targetId={task.id} locale={locale} team={team} />
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {manage && (
          <form key={`${task.status}-${task.updatedAt.getTime()}`} action={updateTaskStatus} className="p-card space-y-3 p-4">
            <h2 className="text-sm font-bold">{t("task.updateStatus")}</h2>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="taskId" value={task.id} />
            <fieldset className="space-y-1.5">
              <legend className="sr-only">{t("task.status")}</legend>
              {TASK_STATUSES.map((s) => (
                <label
                  key={s}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-foreground has-[:checked]:bg-secondary"
                >
                  <input type="radio" name="status" value={s} defaultChecked={s === task.status} className="accent-foreground" />
                  {t(`taskStatus.${s}`)}
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="ts-note" className="p-label text-xs">
                {t("task.statusNote")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </label>
              <textarea id="ts-note" name="note" rows={3} placeholder={t("task.statusNotePlaceholder")} className="p-input" />
            </div>
            <SubmitButton className="w-full">{t("common.save")}</SubmitButton>
          </form>
        )}

        <dl className="p-card divide-y divide-border text-sm">
          <Meta label={t("task.assignee")}>
            {manage ? (
              <form key={task.assigneeId ?? "none"} action={assignTask} className="flex gap-2">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="taskId" value={task.id} />
                <label htmlFor="assigneeId" className="sr-only">{t("task.assignee")}</label>
                <select id="assigneeId" name="assigneeId" defaultValue={task.assigneeId ?? ""} className="p-input py-1.5">
                  <option value="">{t("common.unassigned")}</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <SubmitButton variant="outline" className="px-3 py-1.5">{t("request.assign")}</SubmitButton>
              </form>
            ) : (
              names.get(task.assigneeId ?? "")?.name ?? t("common.karensa")
            )}
          </Meta>
          {task.dueDate && <Meta label={t("task.dueDate")}>{fmtDate(task.dueDate, locale)}</Meta>}
          {task.completedAt && <Meta label={t("task.completedAt")}>{fmtDate(task.completedAt, locale)}</Meta>}
          {req && (
            <Meta label={t("task.fromRequest")}>
              <Link href={`/${locale}/portal/requests/${req.id}`} className="p-link">
                R-{fmtNum(req.number, locale)} · {req.title}
              </Link>
            </Meta>
          )}
        </dl>

        {manage && (
          <details className="p-card">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold marker:hidden">
              {t("common.edit")} · {t("task.details")}
            </summary>
            <form action={updateTaskDetails} className="space-y-3 border-t border-border p-4">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="taskId" value={task.id} />
              <div>
                <label htmlFor="ed-title" className="p-label text-xs">{t("task.title")}</label>
                <input id="ed-title" name="title" required defaultValue={task.title} className="p-input" />
              </div>
              <div>
                <label htmlFor="ed-desc" className="p-label text-xs">{t("task.description")}</label>
                <textarea id="ed-desc" name="description" rows={4} defaultValue={task.description ?? ""} className="p-input" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ed-priority" className="p-label text-xs">{t("task.priority")}</label>
                  <select id="ed-priority" name="priority" defaultValue={task.priority} className="p-input">
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{t(`priority.${p}`)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ed-due" className="p-label text-xs">{t("task.dueDate")}</label>
                  <input id="ed-due" name="dueDate" type="date" defaultValue={toDateInput(task.dueDate)} className="p-input" />
                </div>
              </div>
              <SubmitButton variant="outline" className="w-full">{t("common.save")}</SubmitButton>
            </form>
          </details>
        )}
      </aside>
    </div>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <dt className="mb-1 text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
