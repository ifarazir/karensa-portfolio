import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FolderOpen, Plus } from "lucide-react";
import { FormDialog } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import ProjectFields from "@/components/portal/ProjectFields";
import { Badge, Count, Empty, PageHeader, ProjectMark } from "@/components/portal/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { asLocale, requireAdmin, type Locale } from "@/lib/portal/access";
import { createProject } from "@/lib/portal/actions/admin";
import { fmtNum } from "@/lib/portal/format";
import { brandOptions, projectsFor, splitByPlatform, type ProjectRow } from "@/lib/portal/queries";

export default async function AdminProjects({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const [projects, brands] = await Promise.all([projectsFor(admin), brandOptions()]);
  const { own, platforms } = splitByPlatform(projects);

  const create = (
    <FormDialog
      trigger={{ label: t("project.createTitle"), icon: <Plus aria-hidden /> }}
      title={t("project.createTitle")}
      description={t("project.createLead")}
      action={createProject}
      errorNs="portal.project.errors"
      submitLabel={t("project.create")}
      cancelLabel={t("common.cancel")}
    >
      <ProjectFields locale={locale} idPrefix="np" brands={brands} />
    </FormDialog>
  );

  return (
    <PanelPage
      locale={locale}
      crumbs={[{ label: t("nav.admin") }, { label: t("nav.allProjects") }]}
    >
      <PageHeader title={t("project.allProjects")} actions={create} />

      {projects.length === 0 ? (
        <Empty icon={FolderOpen} title={t("project.noProjects")} />
      ) : (
        <Tabs defaultValue="own" className="flex flex-col gap-4">
          {platforms.length > 0 && (
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <TabsList>
                <TabsTrigger value="own" className="gap-2">
                  {t("project.ownProjects")} <Count n={own.length} locale={locale} />
                </TabsTrigger>
                {platforms.map((g) => (
                  <TabsTrigger key={g.key} value={g.key} className="gap-2">
                    {g.name} <Count n={g.projects.length} locale={locale} />
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}
          <TabsContent value="own" className="mt-0">
            {own.length === 0 ? (
              <Empty icon={FolderOpen} title={t("project.noProjects")} />
            ) : (
              <ProjectTable projects={own} locale={locale} />
            )}
          </TabsContent>
          {platforms.map((g) => (
            <TabsContent key={g.key} value={g.key} className="mt-0">
              <ProjectTable projects={g.projects} locale={locale} platform />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </PanelPage>
  );
}

/** A platform's own table leaves the brand out: it is the same on every row. */
async function ProjectTable({ projects, locale, platform = false }: { projects: ProjectRow[]; locale: Locale; platform?: boolean }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="ps-4">{t("project.name")}</TableHead>
            {!platform && <TableHead className="hidden md:table-cell">{t("project.brand")}</TableHead>}
            <TableHead>{t("common.status")}</TableHead>
            <TableHead className="hidden text-end sm:table-cell">{t("dashboard.stats.openRequests")}</TableHead>
            <TableHead className="hidden pe-4 text-end sm:table-cell">{t("dashboard.stats.activeTasks")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((p) => (
            <TableRow key={p.id} className="relative">
              <TableCell className="w-full max-w-0 ps-4">
                <div className="flex items-center gap-3">
                  <ProjectMark icon={p.icon} />
                  <div className="min-w-0">
                    <Link
                      href={`/${locale}/portal/projects/${p.id}`}
                      className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                      dir="auto"
                    >
                      {p.name}
                    </Link>
                    {p.description && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" dir="auto">{p.description}</p>
                    )}
                  </div>
                </div>
              </TableCell>
              {!platform && (
                <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                  {p.brandName ?? "—"}
                </TableCell>
              )}
              <TableCell>
                <Badge tone={p.status === "active" ? "green" : p.status === "paused" ? "amber" : "muted"}>
                  {t(`projectStatus.${p.status}`)}
                </Badge>
              </TableCell>
              <TableCell className="hidden text-end tabular-nums sm:table-cell">{fmtNum(p.openRequests, locale)}</TableCell>
              <TableCell className="hidden pe-4 text-end tabular-nums sm:table-cell">{fmtNum(p.activeTasks, locale)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
