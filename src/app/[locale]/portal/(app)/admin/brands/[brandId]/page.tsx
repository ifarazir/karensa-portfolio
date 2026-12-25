import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { FolderGit2, FolderOpen, Globe, Lock, Mail, MapPin, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import BrandFields from "@/components/portal/BrandFields";
import BrandStaffCard from "@/components/portal/BrandStaffCard";
import { ServicesCard, WalletsCard } from "@/components/portal/BrandServices";
import ProjectFields from "@/components/portal/ProjectFields";
import { AddResource, ResourceList } from "@/components/portal/Resources";
import { ActionButton, FormDialog } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import { Badge, BrandMark, Empty, PageHeader, ProjectMark } from "@/components/portal/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { createProject, deleteBrand, updateBrand } from "@/lib/portal/actions/admin";
import { listSep } from "@/lib/portal/format";
import { UUID_RE } from "@/lib/portal/form";
import { brandDetail, listResources } from "@/lib/portal/queries";

export default async function BrandPage({ params }: { params: Promise<{ locale: string; brandId: string }> }) {
  const { locale: l, brandId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(brandId)) notFound();
  await requireAdmin(locale);
  const data = await brandDetail(brandId);
  if (!data) notFound();
  const { brand, projects } = data;
  const resources = await listResources({ brandId }, true);
  const t = await getTranslations({ locale, namespace: "portal" });
  const sep = listSep(locale);

  const edit = (
    <FormDialog
      trigger={{ label: t("brand.edit"), icon: <Pencil aria-hidden />, variant: "outline" }}
      title={t("brand.editTitle")}
      action={updateBrand}
      errorNs="portal.brand.errors"
      successTexts={{ saved: t("brand.saved") }}
      submitLabel={t("brand.save")}
      cancelLabel={t("common.cancel")}
      wide
    >
      <BrandFields locale={locale} brand={brand} logo={brand.logo} />
    </FormDialog>
  );

  const newProject = (
    <FormDialog
      trigger={{ label: t("brand.newProject"), icon: <Plus aria-hidden /> }}
      title={t("project.createTitle")}
      description={t("project.createLead")}
      action={createProject}
      errorNs="portal.project.errors"
      submitLabel={t("project.create")}
      cancelLabel={t("common.cancel")}
    >
      <ProjectFields locale={locale} idPrefix="bp" brandId={brand.id} />
    </FormDialog>
  );

  const remove = (
    <ActionButton
      action={deleteBrand}
      fields={{ locale, brandId: brand.id }}
      trigger={{
        label: <span className="sr-only sm:not-sr-only">{t("brand.delete")}</span>,
        icon: <Trash2 aria-hidden />,
        variant: "ghost",
        className: "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
      }}
      confirm={{
        title: t("brand.deleteConfirm", { name: brand.name }),
        description: t("brand.deleteLead"),
        confirmLabel: t("brand.delete"),
        cancelLabel: t("common.cancel"),
        destructive: true,
      }}
    />
  );

  const contact = [
    brand.phone && { icon: Phone, node: <a href={`tel:${brand.phone.replace(/[^\d+]/g, "")}`} dir="ltr" className="hover:underline">{brand.phone}</a> },
    brand.email && { icon: Mail, node: <a href={`mailto:${brand.email}`} dir="ltr" className="break-all hover:underline">{brand.email}</a> },
    brand.website && {
      icon: Globe,
      node: (
        <a href={brand.website} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all hover:underline">
          {brand.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      ),
    },
    brand.address && { icon: MapPin, node: <span className="whitespace-pre-line" dir="auto">{brand.address}</span> },
  ].filter(Boolean) as { icon: typeof Phone; node: React.ReactNode }[];

  return (
    <PanelPage
      locale={locale}
      crumbs={[
        { label: t("nav.admin") },
        { label: t("brand.title"), href: `/${locale}/portal/admin/brands` },
        { label: brand.name },
      ]}
    >
      <PageHeader
        title={
          // The h1 resolves its own direction from the text; keep the logo on the page's start side.
          <span className="flex items-center gap-3" dir={locale === "fa" ? "rtl" : "ltr"}>
            <BrandMark name={brand.name} logo={brand.logo} className="size-12 text-base" />
            <span className="min-w-0" dir="auto">{brand.name}</span>
          </span>
        }
        description={brand.legalName}
        actions={
          <>
            {remove}
            {edit}
            {newProject}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader className="border-b">
              <CardTitle className="text-base">{t("brand.projects")}</CardTitle>
            </CardHeader>
            {projects.length === 0 ? (
              <CardContent className="p-6">
                <Empty icon={FolderOpen} className="border-0 py-8">{t("brand.noProjects")}</Empty>
              </CardContent>
            ) : (
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="ps-4">{t("project.name")}</TableHead>
                    <TableHead>{t("brand.clientReps")}</TableHead>
                    <TableHead className="hidden pe-4 md:table-cell">{t("brand.teamReps")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {projects.map((p) => (
                    <TableRow key={p.id} className="relative">
                      <TableCell className="ps-4 align-top">
                        <div className="flex items-start gap-3">
                          <ProjectMark icon={p.icon} className="size-8" />
                          <div className="min-w-0">
                            <Link
                              href={`/${locale}/portal/projects/${p.id}`}
                              className="block font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                              dir="auto"
                            >
                              {p.name}
                            </Link>
                            {p.status !== "active" && (
                              <Badge tone={p.status === "paused" ? "amber" : "muted"} className="mt-1">
                                {t(`projectStatus.${p.status}`)}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-sm">
                        {p.clients.length ? (
                          p.clients.map((m) => m.name).join(sep)
                        ) : (
                          <span className="text-muted-foreground">{t("brand.noReps")}</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden pe-4 align-top text-sm text-muted-foreground md:table-cell">
                        {p.team.length ? p.team.map((m) => m.name).join(sep) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <ServicesCard brandId={brand.id} locale={locale} />
          <WalletsCard brandId={brand.id} locale={locale} />

          <Card>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b">
              <div className="grid gap-1.5">
                <CardTitle className="text-base">{t("resource.brandTitle")}</CardTitle>
                <CardDescription>{t("resource.brandLead")}</CardDescription>
              </div>
              <AddResource owner={{ brandId: brand.id }} locale={locale} />
            </CardHeader>
            <CardContent className="p-6">
              {resources.length === 0 ? (
                <Empty icon={FolderGit2} className="border-0 py-8">{t("resource.brandEmpty")}</Empty>
              ) : (
                <ResourceList resources={resources} locale={locale} manage narrow />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6">
          {brand.externalId && <BrandStaffCard brandId={brand.id} locale={locale} />}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("brand.contact")}</CardTitle>
            </CardHeader>
            <CardContent>
              {contact.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("brand.noContact")}</p>
              ) : (
                <ul className="grid gap-3 text-sm">
                  {contact.map(({ icon: Icon, node }, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0">{node}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="border-amber-300/70 bg-amber-50/60 dark:border-amber-400/30 dark:bg-amber-400/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="size-4 text-amber-600 dark:text-amber-400" aria-hidden />
                {t("brand.notes")}
              </CardTitle>
              <CardDescription>{t("brand.notesHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              {brand.notes ? (
                <p className="whitespace-pre-wrap text-sm leading-7" dir="auto">{brand.notes}</p>
              ) : (
                <p className="text-sm text-muted-foreground">{t("brand.noNotes")}</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PanelPage>
  );
}
