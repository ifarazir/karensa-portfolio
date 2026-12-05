import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Building2, Plus } from "lucide-react";
import BrandFields from "@/components/portal/BrandFields";
import { FormDialog } from "@/components/portal/dialogs";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import { BrandMark, Empty, PageHeader } from "@/components/portal/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { createBrand } from "@/lib/portal/actions/admin";
import { fmtNum } from "@/lib/portal/format";
import { listBrands } from "@/lib/portal/queries";

export default async function AdminBrands({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const brands = await listBrands();

  const create = (
    <FormDialog
      trigger={{ label: t("brand.new"), icon: <Plus aria-hidden /> }}
      title={t("brand.new")}
      description={t("brand.createLead")}
      action={createBrand}
      errorNs="portal.brand.errors"
      submitLabel={t("brand.create")}
      cancelLabel={t("common.cancel")}
      wide
    >
      <BrandFields locale={locale} />
    </FormDialog>
  );

  return (
    <PanelPage locale={locale} crumbs={[{ label: t("nav.admin") }, { label: t("brand.title") }]}>
      <PageHeader title={t("brand.title")} description={t("brand.lead")} actions={create} />

      {brands.length === 0 ? (
        <Empty icon={Building2} title={t("brand.noBrands")}>
          {t("brand.noBrandsLead")}
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="ps-4">{t("brand.name")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("brand.phone")}</TableHead>
                <TableHead className="text-end">{t("brand.projects")}</TableHead>
                <TableHead className="hidden pe-4 text-end sm:table-cell">{t("brand.activeProjects")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((b) => (
                <TableRow key={b.id} className="relative">
                  <TableCell className="w-full max-w-0 ps-4">
                    <div className="flex items-center gap-3">
                      <BrandMark name={b.name} logo={b.logo} />
                      <div className="min-w-0">
                        <Link
                          href={`/${locale}/portal/admin/brands/${b.id}`}
                          className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                          dir="auto"
                        >
                          {b.name}
                        </Link>
                        {b.legalName && (
                          <p className="truncate text-xs text-muted-foreground" dir="auto">{b.legalName}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                    {b.phone ? <span dir="ltr">{b.phone}</span> : "—"}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{fmtNum(b.projects, locale)}</TableCell>
                  <TableCell className="hidden pe-4 text-end tabular-nums sm:table-cell">
                    {fmtNum(b.activeProjects, locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </PanelPage>
  );
}
