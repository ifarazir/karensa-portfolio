import Link from "next/link";
import { getTranslations } from "next-intl/server";
import SubmitButton from "@/components/portal/SubmitButton";
import { Badge, Empty, List, PageHeader, SectionTitle } from "@/components/portal/ui";
import { asLocale, requireAdmin } from "@/lib/portal/access";
import { createProject } from "@/lib/portal/actions/admin";
import { fmtNum } from "@/lib/portal/format";
import { projectsFor } from "@/lib/portal/queries";

export default async function AdminProjects({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const admin = await requireAdmin(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const projects = await projectsFor(admin);

  return (
    <>
      <PageHeader title={t("project.allProjects")} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section>
          {projects.length === 0 ? (
            <Empty>{t("project.noProjects")}</Empty>
          ) : (
            <List>
              {projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/${locale}/portal/projects/${p.id}`}
                  className="flex items-center gap-4 px-4 py-3.5 hover:bg-secondary/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{p.name}</div>
                    <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
                      <span>{t("dashboard.openRequests", { count: fmtNum(p.openRequests, locale) })}</span>
                      <span>{t("dashboard.activeTasks", { count: fmtNum(p.activeTasks, locale) })}</span>
                    </div>
                  </div>
                  <Badge tone={p.status === "active" ? "green" : "muted"}>{t(`projectStatus.${p.status}`)}</Badge>
                </Link>
              ))}
            </List>
          )}
        </section>

        <aside>
          <form action={createProject} className="p-card space-y-4 p-5">
            <SectionTitle>{t("project.createTitle")}</SectionTitle>
            <input type="hidden" name="locale" value={locale} />
            <div>
              <label htmlFor="name" className="p-label">{t("project.name")}</label>
              <input id="name" name="name" required maxLength={120} className="p-input" />
            </div>
            <div>
              <label htmlFor="description" className="p-label">
                {t("project.description")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </label>
              <textarea id="description" name="description" rows={3} maxLength={1000} className="p-input" />
            </div>
            <SubmitButton className="w-full">{t("project.create")}</SubmitButton>
          </form>
        </aside>
      </div>
    </>
  );
}
