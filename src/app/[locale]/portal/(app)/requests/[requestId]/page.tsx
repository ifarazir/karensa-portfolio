import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { Ban, Eye, ListPlus, RotateCcw, Undo2 } from "lucide-react";
import CommentForm from "@/components/portal/CommentForm";
import { ActionButton, AutoSubmitSelect, FormDialog } from "@/components/portal/dialogs";
import RoundBuilder from "@/components/portal/RoundBuilder";
import Rounds from "@/components/portal/Rounds";
import DatePicker from "@/components/portal/DatePicker";
import RichText from "@/components/portal/RichText";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import Timeline from "@/components/portal/Timeline";
import { Badge, DetailRow, Field, FileList, PageHeader, PRIORITY_TONE, Ref, REQUEST_TONE } from "@/components/portal/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { asLocale, assignableUsers, isTeam, requireProjectView, requireUser } from "@/lib/portal/access";
import {
  assignRequest,
  convertRequest,
  rejectRequest,
  sendRound,
  startReview,
  withdrawRequest,
} from "@/lib/portal/actions/requests";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum } from "@/lib/portal/format";
import { UUID_RE } from "@/lib/portal/form";
import { directFiles, roundsOf, timeline, userNames } from "@/lib/portal/queries";

export default async function RequestPage({ params }: { params: Promise<{ locale: string; requestId: string }> }) {
  const { locale: l, requestId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(requestId)) notFound();
  const user = await requireUser(locale);
  const [req] = await db.select().from(schema.request).where(eq(schema.request.id, requestId));
  if (!req) notFound();
  const access = await requireProjectView(user, req.projectId);
  const team = isTeam(user);
  const manage = access.canManage;

  const [[project], files, rounds, events, names, people, [task]] = await Promise.all([
    db.select().from(schema.project).where(eq(schema.project.id, req.projectId)),
    directFiles({ requestId }),
    roundsOf(requestId),
    timeline({ requestId }, team),
    userNames([req.createdById, req.assigneeId]),
    manage ? assignableUsers(req.projectId) : Promise.resolve([]),
    db.select().from(schema.task).where(eq(schema.task.requestId, requestId)).limit(1),
  ]);

  const t = await getTranslations({ locale, namespace: "portal" });
  const closed = req.status === "converted" || req.status === "rejected" || req.status === "withdrawn";
  const hasOpenRound = rounds.some((r) => !r.answeredAt);
  const statusText =
    team && req.status === "needs_info" ? t("requestStatusTeam.needs_info") : t(`requestStatus.${req.status}`);
  const fields = { locale, requestId: req.id };
  const ref = `R-${fmtNum(req.number, locale)}`;

  const actions = (
    <>
      {manage && req.status === "submitted" && (
        <ActionButton
          action={startReview}
          fields={fields}
          successText={t("request.reviewStarted")}
          trigger={{ label: t("request.startReview"), icon: <Eye aria-hidden />, variant: "outline" }}
        />
      )}
      {manage && !closed && (
        <>
          <FormDialog
            trigger={{
              label: t("request.reject"),
              icon: <Ban aria-hidden />,
              variant: "outline",
              className: "text-destructive hover:bg-destructive/10 hover:text-destructive",
            }}
            title={t("request.reject")}
            description={t("request.rejectLead")}
            action={rejectRequest}
            plain
            submitLabel={t("request.reject")}
            submitVariant="danger"
            cancelLabel={t("common.cancel")}
          >
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="requestId" value={req.id} />
            <Field label={t("request.rejectReason")} htmlFor="rj-note">
              <Textarea id="rj-note" name="note" rows={4} />
            </Field>
          </FormDialog>
          <FormDialog
            trigger={{ label: t("request.convert"), icon: <ListPlus aria-hidden /> }}
            title={t("request.convert")}
            description={t("request.convertLead")}
            action={convertRequest}
            plain
            submitLabel={t("request.convert")}
            cancelLabel={t("common.cancel")}
            wide
          >
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="requestId" value={req.id} />
            <Field label={t("request.convertTitle")} htmlFor="cv-title">
              <Input id="cv-title" name="title" defaultValue={req.title} dir="auto" />
            </Field>
            <Field label={t("task.assignee")} htmlFor="cv-assignee">
              <NativeSelect id="cv-assignee" name="assigneeId" defaultValue={req.assigneeId ?? user.id}>
                <option value="">{t("common.unassigned")}</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </NativeSelect>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("task.priority")} htmlFor="cv-priority">
                <NativeSelect id="cv-priority" name="priority" defaultValue={req.priority}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{t(`priority.${p}`)}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("task.dueDate")} htmlFor="cv-due">
                <DatePicker id="cv-due" name="dueDate" />
              </Field>
            </div>
            <Field label={t("request.statusNote")} htmlFor="cv-note" optional={t("common.optional")}>
              <Textarea id="cv-note" name="note" rows={3} />
            </Field>
          </FormDialog>
        </>
      )}
      {manage && (req.status === "rejected" || req.status === "withdrawn") && (
        <ActionButton
          action={startReview}
          fields={fields}
          successText={t("request.reviewStarted")}
          trigger={{ label: t("request.reopen"), icon: <RotateCcw aria-hidden />, variant: "outline" }}
        />
      )}
      {!team && !closed && (
        <ActionButton
          action={withdrawRequest}
          fields={fields}
          trigger={{
            label: t("request.withdraw"),
            icon: <Undo2 aria-hidden />,
            variant: "outline",
            className: "text-destructive hover:bg-destructive/10 hover:text-destructive",
          }}
          confirm={{
            title: t("request.withdrawConfirm"),
            description: t("request.withdrawLead"),
            confirmLabel: t("request.withdraw"),
            cancelLabel: t("common.cancel"),
            destructive: true,
          }}
        />
      )}
    </>
  );

  return (
    <PanelPage
      locale={locale}
      crumbs={[
        { label: project.name, href: `/${locale}/portal/projects/${project.id}` },
        { label: <span dir="ltr">{ref}</span> },
      ]}
    >
      <PageHeader
        title={req.title}
        badges={
          <>
            <Ref prefix="R" n={req.number} locale={locale} className="me-1" />
            <Badge tone={REQUEST_TONE[req.status]}>{statusText}</Badge>
            <Badge tone="muted">{t(`requestType.${req.type}`)}</Badge>
            {req.priority !== "normal" && <Badge tone={PRIORITY_TONE[req.priority]}>{t(`priority.${req.priority}`)}</Badge>}
          </>
        }
        actions={actions}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("request.description")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <RichText value={req.description} />
              {files.length > 0 && (
                <div className="border-t pt-4">
                  <FileList files={files} locale={locale} />
                </div>
              )}
            </CardContent>
          </Card>

          {rounds.length > 0 && (
            <section className="space-y-3">
              <div className="space-y-1">
                <h2 className="text-base font-semibold">{t("request.rounds")}</h2>
                {!team && hasOpenRound && (
                  <p className="text-sm leading-6 text-muted-foreground">{t("dashboard.waitingOnYouLead")}</p>
                )}
              </div>
              <Rounds rounds={rounds} locale={locale} canAnswer={!team} />
            </section>
          )}

          {manage && !closed && !hasOpenRound && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">{t("request.sendQuestions")}</CardTitle>
              </CardHeader>
              <CardContent>
                <RoundBuilder action={sendRound} requestId={req.id} locale={locale} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">{t("timeline.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Timeline items={events} locale={locale} kind="request" />
              <CommentForm kind="request" targetId={req.id} locale={locale} team={team} />
            </CardContent>
          </Card>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("request.details")}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                <DetailRow label={t("common.status")}>
                  <Badge tone={REQUEST_TONE[req.status]}>{statusText}</Badge>
                </DetailRow>
                <DetailRow label={t("common.type")}>{t(`requestType.${req.type}`)}</DetailRow>
                <DetailRow label={t("request.priority")}>{t(`priority.${req.priority}`)}</DetailRow>
                <DetailRow label={t("request.createdBy")}>{names.get(req.createdById ?? "")?.name ?? "—"}</DetailRow>
                <DetailRow label={t("request.createdAt")}>{fmtDate(req.createdAt, locale)}</DetailRow>
                {!manage && (
                  <DetailRow label={t("request.assignee")}>
                    {names.get(req.assigneeId ?? "")?.name ?? t("common.karensa")}
                  </DetailRow>
                )}
                {task && (
                  <DetailRow label={t("request.linkedTask")}>
                    <Link href={`/${locale}/portal/tasks/${task.id}`} className="underline-offset-4 hover:underline">
                      <span dir="ltr">T-{fmtNum(task.number, locale)}</span> · {t(`taskStatus.${task.status}`)}
                    </Link>
                  </DetailRow>
                )}
              </dl>
              {manage && (
                <div className="mt-3 grid gap-2 border-t pt-4">
                  <span className="text-sm text-muted-foreground">{t("request.assignee")}</span>
                  <AutoSubmitSelect
                    key={req.assigneeId ?? "none"}
                    action={assignRequest}
                    fields={fields}
                    name="assigneeId"
                    label={t("request.assignee")}
                    defaultValue={req.assigneeId ?? ""}
                    successText={t("request.assigned")}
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
