import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FolderOpen, Plus } from "lucide-react";
import { FormDialog } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import { Badge, Empty, Field, PageHeader } from "@/components/portal/ui";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { createProject } from "@/lib/portal/actions/admin";
import { fmtNum } from "@/lib/portal/format";
import { brandOptions, projectsFor } from "@/lib/portal/queries";

export default async function AdminProjects({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const [projects, brands] = await Promise.all([projectsFor(admin), brandOptions()]);

  const create = (
    <FormDialog
      trigger={{ label: t("project.createTitle"), icon: <Plus aria-hidden /> }}
      title={t("project.createTitle")}
      description={t("project.createLead")}
      action={createProject}
      plain
      submitLabel={t("project.create")}
      cancelLabel={t("common.cancel")}
    >
      <input type="hidden" name="locale" value={locale} />
      <Field label={t("project.name")} htmlFor="np-name">
        <Input id="np-name" name="name" required maxLength={120} dir="auto" />
      </Field>
      <Field label={t("project.brand")} htmlFor="np-brand" optional={t("common.optional")}>
        <NativeSelect id="np-brand" name="brandId" defaultValue="">
          <option value="">{t("brand.none")}</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={t("project.description")} htmlFor="np-description" optional={t("common.optional")}>
        <Textarea id="np-description" name="description" rows={3} maxLength={1000} />
      </Field>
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
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="ps-4">{t("project.name")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("project.brand")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead className="hidden text-end sm:table-cell">{t("dashboard.stats.openRequests")}</TableHead>
                <TableHead className="hidden pe-4 text-end sm:table-cell">{t("dashboard.stats.activeTasks")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => (
                <TableRow key={p.id} className="relative">
                  <TableCell className="w-full max-w-0 ps-4">
                    <Link
                      href={`/${locale}/portal/projects/${p.id}`}
                      className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                    >
                      {p.name}
                    </Link>
                    {p.description && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.description}</p>
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                    {p.brandName ?? "—"}
                  </TableCell>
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
      )}
    </PanelPage>
  );
}
