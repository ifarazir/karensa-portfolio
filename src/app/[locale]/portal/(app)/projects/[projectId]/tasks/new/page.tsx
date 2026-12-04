import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import FileInput from "@/components/portal/FileInput";
import SubmitButton from "@/components/portal/SubmitButton";
import { PageHeader } from "@/components/portal/ui";
import { asLocale, assignableUsers, requireProjectManage, requireUser } from "@/lib/portal/access";
import { createTask } from "@/lib/portal/actions/tasks";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES } from "@/lib/portal/db/schema";
import { UUID_RE } from "@/lib/portal/form";

export default async function NewTaskPage({ params }: { params: Promise<{ locale: string; projectId: string }> }) {
  const { locale: l, projectId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(projectId)) notFound();
  const user = await requireUser(locale);
  await requireProjectManage(user, projectId);
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
  if (!project) notFound();
  const t = await getTranslations({ locale, namespace: "portal" });
  const people = await assignableUsers(projectId);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow={<Link href={`/${locale}/portal/projects/${projectId}?tab=tasks`} className="hover:text-foreground">{project.name}</Link>}
        title={t("task.newTitle")}
      />
      <ActionForm action={createTask} errorNs="portal.request.errors" className="p-card space-y-5 p-5 sm:p-6">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="projectId" value={projectId} />
        <div>
          <label htmlFor="title" className="p-label">{t("task.title")}</label>
          <input id="title" name="title" required maxLength={200} className="p-input" />
        </div>
        <div>
          <label htmlFor="description" className="p-label">
            {t("task.description")} <span className="text-muted-foreground">({t("common.optional")})</span>
          </label>
          <textarea id="description" name="description" rows={6} className="p-input leading-7" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="assigneeId" className="p-label">{t("task.assignee")}</label>
            <select id="assigneeId" name="assigneeId" defaultValue={user.id} className="p-input">
              <option value="">{t("common.unassigned")}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="priority" className="p-label">{t("task.priority")}</label>
            <select id="priority" name="priority" defaultValue="normal" className="p-input">
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{t(`priority.${p}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dueDate" className="p-label">{t("task.dueDate")}</label>
            <input id="dueDate" name="dueDate" type="date" className="p-input" />
          </div>
        </div>
        <FileInput name="files" id="files" locale={locale} />
        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Link href={`/${locale}/portal/projects/${projectId}?tab=tasks`} className="p-btn-outline">{t("common.cancel")}</Link>
          <SubmitButton>{t("task.create")}</SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
