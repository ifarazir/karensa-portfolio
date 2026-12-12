import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import ActionForm from "@/components/portal/ActionForm";
import FileInput from "@/components/portal/FileInput";
import RequestDraftFields from "@/components/portal/RequestDraftFields";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import SubmitButton from "@/components/portal/SubmitButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { asLocale, requireProjectView, requireUser } from "@/lib/portal/access";
import { createRequest } from "@/lib/portal/actions/requests";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, REQUEST_TYPES } from "@/lib/portal/db/schema";
import { DRAFT_STATUS_SLOT } from "@/lib/portal/drafts";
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
  const back = `/${locale}/portal/projects/${projectId}`;

  return (
    <PanelPage
      locale={locale}
      crumbs={[{ label: project.name, href: back }, { label: t("request.newTitle") }]}
      className="items-center"
    >
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle className="text-xl leading-snug">{t("request.newTitle")}</CardTitle>
          <CardDescription className="leading-6">{t("request.newLead")}</CardDescription>
        </CardHeader>
        <ActionForm action={createRequest} errorNs="portal.request.errors" className="contents" errorClassName="mx-6 mb-6 w-auto">
          <CardContent className="grid gap-6">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="projectId" value={projectId} />

            <RequestDraftFields
              userId={user.id}
              projectId={projectId}
              types={REQUEST_TYPES}
              priorities={PRIORITIES}
            />

            <FileInput name="files" id="files" locale={locale} />
          </CardContent>
          <CardFooter className="flex-wrap justify-end gap-2 border-t pt-6">
            <span id={DRAFT_STATUS_SLOT} className="me-auto" />
            <Button variant="outline" asChild>
              <Link href={back}>{t("common.cancel")}</Link>
            </Button>
            <SubmitButton>{t("request.submit")}</SubmitButton>
          </CardFooter>
        </ActionForm>
      </Card>
    </PanelPage>
  );
}
