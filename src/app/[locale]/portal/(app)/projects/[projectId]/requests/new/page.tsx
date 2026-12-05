import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { Bug, CircleHelp, PenLine, Sparkles } from "lucide-react";
import ActionForm from "@/components/portal/ActionForm";
import FileInput from "@/components/portal/FileInput";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import RichTextEditor from "@/components/portal/RichTextEditor";
import SubmitButton from "@/components/portal/SubmitButton";
import { Field } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { asLocale, requireProjectView, requireUser } from "@/lib/portal/access";
import { createRequest } from "@/lib/portal/actions/requests";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, REQUEST_TYPES } from "@/lib/portal/db/schema";
import { UUID_RE } from "@/lib/portal/form";

const TYPE_ICON = { feature: Sparkles, bug: Bug, change: PenLine, question: CircleHelp } as const;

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

            <fieldset className="grid gap-3">
              <legend className="mb-3 text-sm font-medium">{t("request.type")}</legend>
              <RadioGroup name="type" defaultValue={REQUEST_TYPES[0]} className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {REQUEST_TYPES.map((type) => {
                  const Icon = TYPE_ICON[type as keyof typeof TYPE_ICON] ?? Sparkles;
                  return (
                    <Label
                      key={type}
                      htmlFor={`type-${type}`}
                      className="flex cursor-pointer flex-col items-start gap-3 rounded-lg border p-3 font-normal transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon className="size-4 text-muted-foreground" aria-hidden />
                        <RadioGroupItem value={type} id={`type-${type}`} />
                      </div>
                      <span className="text-sm font-medium">{t(`requestType.${type}`)}</span>
                    </Label>
                  );
                })}
              </RadioGroup>
            </fieldset>

            <Field label={t("request.title")} htmlFor="title">
              <Input id="title" name="title" required maxLength={200} placeholder={t("request.titlePlaceholder")} dir="auto" />
            </Field>

            <Field label={t("request.description")} htmlFor="description">
              <RichTextEditor
                id="description"
                name="description"
                label={t("request.description")}
                placeholder={t("request.descriptionPlaceholder")}
                minHeight={260}
                uploadUrl={`/api/portal/projects/${projectId}/images`}
              />
            </Field>

            <Field label={t("request.priority")} htmlFor="priority" className="sm:max-w-xs">
              <NativeSelect id="priority" name="priority" defaultValue="normal">
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{t(`priority.${p}`)}</option>
                ))}
              </NativeSelect>
            </Field>

            <FileInput name="files" id="files" locale={locale} />
          </CardContent>
          <CardFooter className="justify-end gap-2 border-t pt-6">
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
