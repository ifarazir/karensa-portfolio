import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import FileInput from "@/components/portal/FileInput";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import DatePicker from "@/components/portal/DatePicker";
import RichTextEditor from "@/components/portal/RichTextEditor";
import SubmitButton from "@/components/portal/SubmitButton";
import { Field } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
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
  const back = `/${locale}/portal/projects/${projectId}?tab=tasks`;

  return (
    <PanelPage
      locale={locale}
      crumbs={[{ label: project.name, href: back }, { label: t("task.newTitle") }]}
      className="items-center"
    >
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle className="text-xl leading-snug">{t("task.newTitle")}</CardTitle>
        </CardHeader>
        <ActionForm action={createTask} errorNs="portal.request.errors" className="contents" errorClassName="mx-6 mb-6 w-auto">
          <CardContent className="grid gap-6">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="projectId" value={projectId} />
            <Field label={t("task.title")} htmlFor="title">
              <Input id="title" name="title" required maxLength={200} dir="auto" />
            </Field>
            <Field label={t("task.description")} htmlFor="description" optional={t("common.optional")}>
              <RichTextEditor
                id="description"
                name="description"
                label={t("task.description")}
                minHeight={200}
                uploadUrl={`/api/portal/projects/${projectId}/images`}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t("task.assignee")} htmlFor="assigneeId">
                <NativeSelect id="assigneeId" name="assigneeId" defaultValue={user.id}>
                  <option value="">{t("common.unassigned")}</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("task.priority")} htmlFor="priority">
                <NativeSelect id="priority" name="priority" defaultValue="normal">
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{t(`priority.${p}`)}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("task.dueDate")} htmlFor="dueDate">
                <DatePicker id="dueDate" name="dueDate" />
              </Field>
            </div>
            <FileInput name="files" id="files" locale={locale} />
          </CardContent>
          <CardFooter className="justify-end gap-2 border-t pt-6">
            <Button variant="outline" asChild>
              <Link href={back}>{t("common.cancel")}</Link>
            </Button>
            <SubmitButton>{t("task.create")}</SubmitButton>
          </CardFooter>
        </ActionForm>
      </Card>
    </PanelPage>
  );
}
