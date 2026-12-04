import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import FileInput from "@/components/portal/FileInput";
import SubmitButton from "@/components/portal/SubmitButton";
import { PageHeader } from "@/components/portal/ui";
import { asLocale, requireProjectView, requireUser } from "@/lib/portal/access";
import { createRequest } from "@/lib/portal/actions/requests";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, REQUEST_TYPES } from "@/lib/portal/db/schema";
import { UUID_RE } from "@/lib/portal/form";

export default async function NewRequestPage({ params }: { params: Promise<{ locale: string; projectId: string }> }) {
  const { locale: l, projectId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(projectId)) notFound();
  const user = await requireUser(locale);
  await requireProjectView(user, projectId);
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
  if (!project) notFound();
  const t = await getTranslations({ locale, namespace: "portal" });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow={<Link href={`/${locale}/portal/projects/${projectId}`} className="hover:text-foreground">{project.name}</Link>}
        title={t("request.newTitle")}
        lead={t("request.newLead")}
      />
      <ActionForm action={createRequest} errorNs="portal.request.errors" className="p-card space-y-5 p-5 sm:p-6">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="projectId" value={projectId} />

        <fieldset>
          <legend className="p-label">{t("request.type")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {REQUEST_TYPES.map((type, i) => (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-foreground has-[:checked]:bg-secondary"
              >
                <input type="radio" name="type" value={type} defaultChecked={i === 0} className="accent-foreground" />
                {t(`requestType.${type}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="title" className="p-label">{t("request.title")}</label>
          <input id="title" name="title" required maxLength={200} placeholder={t("request.titlePlaceholder")} className="p-input" />
        </div>

        <div>
          <label htmlFor="description" className="p-label">{t("request.description")}</label>
          <textarea
            id="description"
            name="description"
            required
            rows={7}
            placeholder={t("request.descriptionPlaceholder")}
            className="p-input leading-7"
          />
        </div>

        <div className="sm:w-1/2">
          <label htmlFor="priority" className="p-label">{t("request.priority")}</label>
          <select id="priority" name="priority" defaultValue="normal" className="p-input">
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{t(`priority.${p}`)}</option>
            ))}
          </select>
        </div>

        <FileInput name="files" id="files" locale={locale} />

        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Link href={`/${locale}/portal/projects/${projectId}`} className="p-btn-outline">{t("common.cancel")}</Link>
          <SubmitButton>{t("request.submit")}</SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
