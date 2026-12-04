import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { RequestRows, TaskRows } from "@/components/portal/Rows";
import { Badge, Empty, PageHeader, SectionTitle } from "@/components/portal/ui";
import { asLocale, isTeam, requireUser } from "@/lib/portal/access";
import { fmtNum } from "@/lib/portal/format";
import { dashboardFor, projectsFor } from "@/lib/portal/queries";

export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const user = await requireUser(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const team = isTeam(user);
  const [projects, data] = await Promise.all([projectsFor(user), dashboardFor(user)]);

  const projectGrid =
    projects.length === 0 ? (
      <Empty>{user.role === "admin" ? t("project.noProjects") : t("dashboard.noProjects")}</Empty>
    ) : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <Link
            key={p.id}
            href={`/${locale}/portal/projects/${p.id}`}
            className="p-card block p-5 transition-colors hover:border-foreground/30"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-bold">{p.name}</h3>
              {p.status !== "active" && <Badge tone="muted">{t(`projectStatus.${p.status}`)}</Badge>}
            </div>
            {p.description && (
              <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted-foreground">{p.description}</p>
            )}
            <div className="mt-4 flex gap-4 text-xs text-muted-foreground">
              <span>{t("dashboard.openRequests", { count: fmtNum(p.openRequests, locale) })}</span>
              <span>{t("dashboard.activeTasks", { count: fmtNum(p.activeTasks, locale) })}</span>
            </div>
          </Link>
        ))}
      </div>
    );

  return (
    <>
      <PageHeader
        title={t("dashboard.greeting", { name: user.name.split(" ")[0] })}
        lead={team ? t("dashboard.leadTeam") : t("dashboard.leadClient")}
      />

      <div className="space-y-10">
        {!team && data.waiting.length > 0 && (
          <section>
            <SectionTitle>{t("dashboard.waitingOnYou")}</SectionTitle>
            <p className="-mt-1 mb-3 text-sm text-muted-foreground">{t("dashboard.waitingOnYouLead")}</p>
            <RequestRows rows={data.waiting} locale={locale} team={false} showProject emptyText="" />
          </section>
        )}

        {team && (
          <>
            <section>
              <SectionTitle>{t("dashboard.needsReview")}</SectionTitle>
              <RequestRows rows={data.review} locale={locale} team showProject emptyText={t("common.empty")} />
            </section>
            <section>
              <SectionTitle>{t("dashboard.myTasks")}</SectionTitle>
              <TaskRows rows={data.myTasks} locale={locale} showProject emptyText={t("common.empty")} />
            </section>
            {data.myRequests.length > 0 && (
              <section>
                <SectionTitle>{t("dashboard.myRequests")}</SectionTitle>
                <RequestRows rows={data.myRequests} locale={locale} team showProject emptyText="" />
              </section>
            )}
          </>
        )}

        <section>
          <SectionTitle>{t("dashboard.projects")}</SectionTitle>
          {projectGrid}
        </section>

        {!team && data.recentTasks.length > 0 && (
          <section>
            <SectionTitle>{t("dashboard.recentTasks")}</SectionTitle>
            <TaskRows rows={data.recentTasks} locale={locale} showProject emptyText="" />
          </section>
        )}
      </div>
    </>
  );
}
