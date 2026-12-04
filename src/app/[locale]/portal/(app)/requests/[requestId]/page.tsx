import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import CommentForm from "@/components/portal/CommentForm";
import RoundBuilder from "@/components/portal/RoundBuilder";
import Rounds from "@/components/portal/Rounds";
import SubmitButton from "@/components/portal/SubmitButton";
import Timeline from "@/components/portal/Timeline";
import { Badge, FileList, PRIORITY_TONE, Ref, REQUEST_TONE, SectionTitle } from "@/components/portal/ui";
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

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        <header>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={`/${locale}/portal/projects/${project.id}`} className="hover:text-foreground">
              {project.name}
            </Link>
            <span aria-hidden>/</span>
            <Ref prefix="R" n={req.number} locale={locale} />
          </div>
          <h1 className="text-2xl font-bold leading-snug sm:text-3xl" dir="auto">{req.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={REQUEST_TONE[req.status]}>{statusText}</Badge>
            <Badge tone="muted">{t(`requestType.${req.type}`)}</Badge>
            <Badge tone={PRIORITY_TONE[req.priority]}>{t(`priority.${req.priority}`)}</Badge>
          </div>
        </header>

        <section className="p-card p-5">
          <p className="whitespace-pre-wrap text-sm leading-8" dir="auto">{req.description}</p>
          {files.length > 0 && (
            <div className="mt-4 border-t border-border pt-4">
              <FileList files={files} locale={locale} />
            </div>
          )}
        </section>

        {rounds.length > 0 && (
          <section>
            <SectionTitle>{t("request.rounds")}</SectionTitle>
            {!team && hasOpenRound && (
              <p className="-mt-1 mb-3 text-sm text-muted-foreground">{t("dashboard.waitingOnYouLead")}</p>
            )}
            <Rounds rounds={rounds} locale={locale} canAnswer={!team} />
          </section>
        )}

        {manage && !closed && !hasOpenRound && (
          <section className="p-card p-5">
            <SectionTitle>{t("request.sendQuestions")}</SectionTitle>
            <RoundBuilder action={sendRound} requestId={req.id} locale={locale} />
          </section>
        )}

        <section>
          <SectionTitle>{t("timeline.title")}</SectionTitle>
          <div className="space-y-5">
            <Timeline items={events} locale={locale} kind="request" />
            <CommentForm kind="request" targetId={req.id} locale={locale} team={team} />
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <dl className="p-card divide-y divide-border text-sm">
          <Meta label={t("request.createdBy")}>{names.get(req.createdById ?? "")?.name ?? "—"}</Meta>
          <Meta label={t("request.createdAt")}>{fmtDate(req.createdAt, locale)}</Meta>
          <Meta label={t("request.assignee")}>
            {manage ? (
              <form key={req.assigneeId ?? "none"} action={assignRequest} className="flex gap-2">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="requestId" value={req.id} />
                <label htmlFor="assigneeId" className="sr-only">{t("request.assignee")}</label>
                <select id="assigneeId" name="assigneeId" defaultValue={req.assigneeId ?? ""} className="p-input py-1.5">
                  <option value="">{t("common.unassigned")}</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <SubmitButton variant="outline" className="px-3 py-1.5">{t("request.assign")}</SubmitButton>
              </form>
            ) : (
              names.get(req.assigneeId ?? "")?.name ?? t("common.karensa")
            )}
          </Meta>
          {task && (
            <Meta label={t("request.linkedTask")}>
              <Link href={`/${locale}/portal/tasks/${task.id}`} className="p-link">
                T-{fmtNum(task.number, locale)} · {t(`taskStatus.${task.status}`)}
              </Link>
            </Meta>
          )}
        </dl>

        {manage && !closed && (
          <div className="p-card space-y-4 p-4">
            <h2 className="text-sm font-bold">{t("request.manage")}</h2>

            {req.status === "submitted" && (
              <form action={startReview}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="requestId" value={req.id} />
                <SubmitButton variant="outline" className="w-full">{t("request.startReview")}</SubmitButton>
              </form>
            )}

            <details className="group rounded-lg border border-border">
              <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold marker:hidden">
                {t("request.convert")}
              </summary>
              <form action={convertRequest} className="space-y-3 border-t border-border p-3">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="requestId" value={req.id} />
                <div>
                  <label htmlFor="cv-title" className="p-label text-xs">{t("request.convertTitle")}</label>
                  <input id="cv-title" name="title" defaultValue={req.title} className="p-input" />
                </div>
                <div>
                  <label htmlFor="cv-assignee" className="p-label text-xs">{t("task.assignee")}</label>
                  <select id="cv-assignee" name="assigneeId" defaultValue={req.assigneeId ?? user.id} className="p-input">
                    <option value="">{t("common.unassigned")}</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="cv-priority" className="p-label text-xs">{t("task.priority")}</label>
                    <select id="cv-priority" name="priority" defaultValue={req.priority} className="p-input">
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{t(`priority.${p}`)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cv-due" className="p-label text-xs">{t("task.dueDate")}</label>
                    <input id="cv-due" name="dueDate" type="date" className="p-input" />
                  </div>
                </div>
                <div>
                  <label htmlFor="cv-note" className="p-label text-xs">
                    {t("request.statusNote")} <span className="text-muted-foreground">({t("common.optional")})</span>
                  </label>
                  <textarea id="cv-note" name="note" rows={2} className="p-input" />
                </div>
                <SubmitButton className="w-full">{t("request.convert")}</SubmitButton>
              </form>
            </details>

            <details className="rounded-lg border border-border">
              <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-destructive marker:hidden">
                {t("request.reject")}
              </summary>
              <form action={rejectRequest} className="space-y-3 border-t border-border p-3">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="requestId" value={req.id} />
                <div>
                  <label htmlFor="rj-note" className="p-label text-xs">{t("request.rejectReason")}</label>
                  <textarea id="rj-note" name="note" rows={3} className="p-input" />
                </div>
                <SubmitButton variant="danger" className="w-full">{t("request.reject")}</SubmitButton>
              </form>
            </details>
          </div>
        )}

        {manage && (req.status === "rejected" || req.status === "withdrawn") && (
          <form action={startReview} className="p-card p-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="requestId" value={req.id} />
            <SubmitButton variant="outline" className="w-full">{t("request.reopen")}</SubmitButton>
          </form>
        )}

        {!team && !closed && (
          <form action={withdrawRequest}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="requestId" value={req.id} />
            <SubmitButton variant="danger" className="w-full" confirm={t("request.withdrawConfirm")}>
              {t("request.withdraw")}
            </SubmitButton>
          </form>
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
