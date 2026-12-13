import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import CommentForm from "@/components/portal/CommentForm";
import { AutoSubmitSelect, FormDialog } from "@/components/portal/dialogs";
import DatePicker from "@/components/portal/DatePicker";
import FileInput from "@/components/portal/FileInput";
import RichText from "@/components/portal/RichText";
import RichTextEditor from "@/components/portal/RichTextEditor";
import Rounds from "@/components/portal/Rounds";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import TaskReview from "@/components/portal/TaskReview";
import Timeline from "@/components/portal/Timeline";
import { Badge, DetailRow, Field, FileList, PageHeader, PRIORITY_TONE, Ref, TASK_TONE } from "@/components/portal/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { asLocale, assignableUsers, isTeam, requireProjectView, requireUser } from "@/lib/portal/access";
import { assignTask, updateTaskDetails, updateTaskStatus } from "@/lib/portal/actions/tasks";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, TASK_STATUSES } from "@/lib/portal/db/schema";
import { TASK_NEXT } from "@/lib/portal/task-flow";
import { fmtDate, fmtNum, toDateInput } from "@/lib/portal/format";
import { UUID_RE } from "@/lib/portal/form";
import { toRichHtml } from "@/lib/portal/richtext";
import { directFiles, roundsOf, timeline, userNames } from "@/lib/portal/queries";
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
  // The client checks the work once the team marks it ready for test.
  const review = !team && task.status === "ready_for_test";

  const [[project], taskFiles, requestFiles, allEvents, rounds, names, people, [req]] = await Promise.all([
    db.select().from(schema.project).where(eq(schema.project.id, task.projectId)),
    directFiles({ taskId }),
    // A task made from a request carries the request's files.
    task.requestId ? directFiles({ requestId: task.requestId }) : Promise.resolve([]),
    // ...and the request's history and conversation, so nothing said there is lost.
    timeline({ taskId, requestId: task.requestId }, team),
    task.requestId ? roundsOf(task.requestId) : Promise.resolve([]),
    userNames([task.assigneeId]),
    manage ? assignableUsers(task.projectId) : Promise.resolve([]),
    task.requestId
      ? db.select().from(schema.request).where(eq(schema.request.id, task.requestId))
      : Promise.resolve([]),
  ]);
  const files = [...requestFiles, ...taskFiles];
  // The request's "converted" entry repeats the task's own "created" entry.
  const events = allEvents.filter((e) => !(e.requestId && e.kind === "converted"));
  const t = await getTranslations({ locale, namespace: "portal" });
  const stepIndex = TASK_STATUSES.indexOf(task.status);
  const flow = TASK_STATUSES.filter((s) => s !== "on_hold");
  const ref = `T-${fmtNum(task.number, locale)}`;
  const fields = { locale, taskId: task.id };

  const edit = manage && (
    <FormDialog
      trigger={{ label: t("common.edit"), icon: <Pencil aria-hidden />, variant: "outline" }}
      title={t("task.edit")}
      action={updateTaskDetails}
      plain
      successText={t("common.saved")}
      submitLabel={t("common.save")}
      cancelLabel={t("common.cancel")}
      wide
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="taskId" value={task.id} />
      <Field label={t("task.title")} htmlFor="ed-title">
        <Input id="ed-title" name="title" required maxLength={200} defaultValue={task.title} dir="auto" />
      </Field>
      <Field label={t("task.description")} htmlFor="ed-desc">
        <RichTextEditor
          id="ed-desc"
          name="description"
          label={t("task.description")}
          defaultValue={toRichHtml(task.description)}
          minHeight={180}
          stickyToolbar={false}
          uploadUrl={`/api/portal/projects/${task.projectId}/images`}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("task.priority")} htmlFor="ed-priority">
          <NativeSelect id="ed-priority" name="priority" defaultValue={task.priority}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{t(`priority.${p}`)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("task.dueDate")} htmlFor="ed-due">
          <DatePicker id="ed-due" name="dueDate" defaultValue={toDateInput(task.dueDate)} />
        </Field>
      </div>
    </FormDialog>
  );

  return (
    <PanelPage
      locale={locale}
      crumbs={[
        { label: project.name, href: `/${locale}/portal/projects/${project.id}?tab=tasks` },
        { label: <span dir="ltr">{ref}</span> },
      ]}
    >
      <PageHeader
        title={task.title}
        badges={
          <>
            <Ref prefix="T" n={task.number} locale={locale} className="me-1" />
            <Badge tone={TASK_TONE[task.status]}>{t(`taskStatus.${task.status}`)}</Badge>
            {task.priority !== "normal" && (
              <Badge tone={PRIORITY_TONE[task.priority]}>{t(`priority.${task.priority}`)}</Badge>
            )}
          </>
        }
        actions={edit}
      />

      {review && (
        <TaskReview locale={locale} taskId={task.id}>
          <Field label={t("task.changes")} htmlFor="tr-changes">
            <RichTextEditor
              id="tr-changes"
              name="changes"
              label={t("task.changes")}
              placeholder={t("task.changesPlaceholder")}
              minHeight={160}
              stickyToolbar={false}
              uploadUrl={`/api/portal/projects/${task.projectId}/images`}
            />
          </Field>
          <FileInput name="files" id="tr-files" locale={locale} />
        </TaskReview>
      )}

      {/* Progress through the workflow */}
      <Card>
        <CardContent className="p-4 md:p-5">
          <ol className="grid grid-cols-4 gap-2" aria-label={t("task.progress")}>
            {flow.map((s, i) => {
              const at = TASK_STATUSES.indexOf(s);
              const reached = task.status !== "on_hold" && at <= stepIndex;
              const current = s === task.status;
              return (
                <li key={s} aria-current={current ? "step" : undefined} className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                        reached ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground",
                      )}
                    >
                      {reached && !current ? <Check className="size-3.5" aria-hidden /> : fmtNum(i + 1, locale)}
                    </span>
                    <div className={cn("h-px flex-1", i === flow.length - 1 ? "hidden" : reached && at < stepIndex ? "bg-primary" : "bg-border")} />
                  </div>
                  <div className={cn("mt-2 truncate text-xs", current ? "font-semibold text-foreground" : "text-muted-foreground")}>
                    {t(`taskStatus.${s}`)}
                  </div>
                </li>
              );
            })}
          </ol>
          {task.status === "on_hold" && (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{t("taskStatus.on_hold")}</p>
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {(task.description || files.length > 0) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t("task.description")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {task.description && <RichText value={task.description} />}
                {files.length > 0 && (
                  <div className={cn(task.description && "border-t pt-4")}>
                    <FileList files={files} locale={locale} />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {rounds.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">{t("request.rounds")}</h2>
              <Rounds rounds={rounds} locale={locale} canAnswer={false} />
            </section>
          )}

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">{t("timeline.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Timeline items={events} locale={locale} kind="task" />
              <CommentForm kind="task" targetId={task.id} locale={locale} team={team} />
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          {manage && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
                <CardTitle className="text-base">{t("task.status")}</CardTitle>
                <Badge tone={TASK_TONE[task.status]}>{t(`taskStatus.${task.status}`)}</Badge>
              </CardHeader>
              <CardContent className="grid gap-2">
                {/* Only the next steps of the flow, so a task can't skip one by mistake. */}
                {TASK_NEXT[task.status].map((s, i) => (
                  <FormDialog
                    key={s}
                    trigger={{
                      label: t(`taskStatus.${s}`),
                      icon: <ArrowLeft aria-hidden className="ltr:rotate-180" />,
                      variant: i === 0 ? undefined : "outline",
                      className: "w-full justify-between flex-row-reverse",
                    }}
                    title={t("task.moveTo", { status: t(`taskStatus.${s}`) })}
                    action={updateTaskStatus}
                    plain
                    successText={t("task.statusSaved")}
                    submitLabel={t("task.moveTo", { status: t(`taskStatus.${s}`) })}
                    cancelLabel={t("common.cancel")}
                    large
                  >
                    <input type="hidden" name="locale" value={locale} />
                    <input type="hidden" name="taskId" value={task.id} />
                    <input type="hidden" name="status" value={s} />
                    <Field label={t("task.statusNote")} htmlFor={`ts-note-${s}`} optional={t("common.optional")}>
                      <RichTextEditor
                        id={`ts-note-${s}`}
                        name="note"
                        label={t("task.statusNote")}
                        placeholder={t("task.statusNotePlaceholder")}
                        minHeight={320}
                        stickyToolbar={false}
                        uploadUrl={`/api/portal/projects/${task.projectId}/images`}
                      />
                    </Field>
                  </FormDialog>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("common.details")}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                <DetailRow label={t("task.status")}>
                  <Badge tone={TASK_TONE[task.status]}>{t(`taskStatus.${task.status}`)}</Badge>
                </DetailRow>
                <DetailRow label={t("task.priority")}>{t(`priority.${task.priority}`)}</DetailRow>
                {!manage && (
                  <DetailRow label={t("task.assignee")}>
                    {names.get(task.assigneeId ?? "")?.name ?? t("common.karensa")}
                  </DetailRow>
                )}
                <DetailRow label={t("task.dueDate")}>{task.dueDate ? fmtDate(task.dueDate, locale) : "—"}</DetailRow>
                {task.completedAt && <DetailRow label={t("task.completedAt")}>{fmtDate(task.completedAt, locale)}</DetailRow>}
                {req && (
                  <DetailRow label={t("task.fromRequest")}>
                    <Link href={`/${locale}/portal/requests/${req.id}`} className="underline-offset-4 hover:underline">
                      <span dir="ltr">R-{fmtNum(req.number, locale)}</span>
                    </Link>
                  </DetailRow>
                )}
              </dl>
              {manage && (
                <div className="mt-3 grid gap-2 border-t pt-4">
                  <span className="text-sm text-muted-foreground">{t("task.assignee")}</span>
                  <AutoSubmitSelect
                    key={task.assigneeId ?? "none"}
                    action={assignTask}
                    fields={fields}
                    name="assigneeId"
                    label={t("task.assignee")}
                    defaultValue={task.assigneeId ?? ""}
                    successText={t("task.assigned")}
                    options={[
                      { value: "", label: t("common.unassigned") },
                      ...people.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </PanelPage>
  );
}
