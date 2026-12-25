import Link from "next/link";
import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { CircleHelp, FolderKanban, FolderOpen, Inbox, ListChecks, MessageSquareText, type LucideIcon } from "lucide-react";
import PushPrompt from "@/components/portal/PushPrompt";
import { RequestRows, TaskRows } from "@/components/portal/Rows";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import { Badge, Count, Empty, PageHeader, ProjectMark } from "@/components/portal/ui";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { asLocale, isTeam, requireUser, type Locale } from "@/lib/portal/access";
import { db, schema } from "@/lib/portal/db";
import { fmtNum } from "@/lib/portal/format";
import { vapidKeys } from "@/lib/portal/push";
import { dashboardFor, projectsFor, splitByPlatform, type ProjectRow } from "@/lib/portal/queries";
import { cn } from "@/lib/utils";

export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const user = await requireUser(locale);
  const t = await getTranslations({ locale, namespace: "portal" });
  const team = isTeam(user);
  const [projects, data, [device]] = await Promise.all([
    projectsFor(user),
    dashboardFor(user),
    db
      .select({ id: schema.pushSubscription.id })
      .from(schema.pushSubscription)
      .where(eq(schema.pushSubscription.userId, user.id))
      .limit(1),
  ]);
  // Suggest push to anyone with no device getting it yet.
  const pushKey = device ? null : (vapidKeys()?.publicKey ?? null);

  const { own, platforms } = splitByPlatform(projects);
  const live = projects.filter((p) => p.status !== "archived");
  const openRequests = live.reduce((n, p) => n + p.openRequests, 0);
  const activeTasks = live.reduce((n, p) => n + p.activeTasks, 0);

  const stats: Stat[] = team
    ? [
        { label: t("dashboard.stats.review"), value: data.review.length, icon: Inbox, highlight: data.review.length > 0 },
        { label: t("dashboard.stats.myTasks"), value: data.myTasks.length, icon: ListChecks },
        { label: t("dashboard.stats.waitingClient"), value: data.myRequests.length + data.myToTest.length, icon: CircleHelp },
        { label: t("dashboard.stats.projects"), value: own.filter((p) => p.status !== "archived").length, icon: FolderKanban },
      ]
    : [
        {
          label: t("dashboard.stats.waiting"),
          value: data.waiting.length + data.toTest.length,
          icon: CircleHelp,
          highlight: data.waiting.length + data.toTest.length > 0,
        },
        { label: t("dashboard.stats.openRequests"), value: openRequests, icon: Inbox },
        { label: t("dashboard.stats.activeTasks"), value: activeTasks, icon: ListChecks },
        { label: t("dashboard.stats.projects"), value: live.length, icon: FolderKanban },
      ];

  return (
    <PanelPage locale={locale} crumbs={[{ label: t("nav.dashboard") }]}>
      <PageHeader
        title={t("dashboard.greeting", { name: user.name.split(" ")[0] })}
        description={team ? t("dashboard.leadTeam") : t("dashboard.leadClient")}
      />

      {pushKey && <PushPrompt publicKey={pushKey} />}

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} stat={s} locale={locale} />
        ))}
      </div>

      {team ? (
        <Tabs defaultValue="review" className="flex flex-col gap-4">
          <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <TabsList>
              <TabsTrigger value="review" className="gap-2">
                {t("dashboard.needsReview")} <Count n={data.review.length} locale={locale} />
              </TabsTrigger>
              <TabsTrigger value="tasks" className="gap-2">
                {t("dashboard.myTasks")} <Count n={data.myTasks.length} locale={locale} />
              </TabsTrigger>
              <TabsTrigger value="toTest" className="gap-2">
                {t("dashboard.myToTest")} <Count n={data.myToTest.length} locale={locale} />
              </TabsTrigger>
              <TabsTrigger value="waiting" className="gap-2">
                {t("dashboard.myRequests")} <Count n={data.myRequests.length} locale={locale} />
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="review" className="mt-0">
            <RequestRows rows={data.review} locale={locale} team showProject emptyText={t("dashboard.allClear")} />
          </TabsContent>
          <TabsContent value="tasks" className="mt-0">
            <TaskRows rows={data.myTasks} locale={locale} showProject emptyText={t("dashboard.allClear")} />
          </TabsContent>
          <TabsContent value="toTest" className="mt-0">
            <TaskRows rows={data.myToTest} locale={locale} showProject emptyText={t("common.empty")} />
          </TabsContent>
          <TabsContent value="waiting" className="mt-0">
            <RequestRows rows={data.myRequests} locale={locale} team showProject emptyText={t("common.empty")} />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          {data.toTest.length > 0 && (
            <section className="space-y-3">
              <SectionHeading title={t("dashboard.toTest")} description={t("dashboard.toTestLead")} />
              <TaskRows rows={data.toTest} locale={locale} showProject emptyText="" />
            </section>
          )}
          {data.waiting.length > 0 && (
            <section className="space-y-3">
              <SectionHeading title={t("dashboard.waitingOnYou")} description={t("dashboard.waitingOnYouLead")} />
              <RequestRows rows={data.waiting} locale={locale} team={false} showProject emptyText="" />
            </section>
          )}
        </>
      )}

      {(own.length > 0 || platforms.length === 0) && (
        <section className="space-y-3">
          <SectionHeading title={t("dashboard.projects")} />
          {own.length === 0 ? (
            <Empty icon={FolderOpen}>
              {user.role === "admin" ? t("project.noProjects") : t("dashboard.noProjects")}
            </Empty>
          ) : (
            <ProjectCards projects={own} locale={locale} />
          )}
        </section>
      )}

      {platforms.map((g) => (
        <section key={g.key} className="space-y-3">
          <SectionHeading title={g.name} description={t("dashboard.platformLead", { name: g.name })} />
          <ProjectCards projects={g.projects} locale={locale} platform />
        </section>
      ))}

      {!team && data.recentTasks.length > 0 && (
        <section className="space-y-3">
          <SectionHeading title={t("dashboard.recentTasks")} />
          <TaskRows rows={data.recentTasks} locale={locale} showProject emptyText="" />
        </section>
      )}
    </PanelPage>
  );
}

/** A platform's cards leave the description out: it is the same text on every one. */
async function ProjectCards({ projects, locale, platform = false }: { projects: ProjectRow[]; locale: Locale; platform?: boolean }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {projects.map((p) => (
        <Card key={p.id} className="group relative flex flex-col transition-colors hover:border-foreground/25">
          <CardHeader className="gap-1 space-y-0 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <ProjectMark icon={p.icon} />
                <CardTitle className="min-w-0 text-base leading-snug">
                  <Link
                    href={`/${locale}/portal/projects/${p.id}`}
                    className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    dir="auto"
                  >
                    {p.name}
                  </Link>
                </CardTitle>
              </div>
              {p.status !== "active" && <Badge tone="muted">{t(`projectStatus.${p.status}`)}</Badge>}
            </div>
            {p.description && !platform && (
              <CardDescription className="line-clamp-2 leading-6">{p.description}</CardDescription>
            )}
          </CardHeader>
          <CardFooter className="mt-auto gap-4 border-t pt-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareText className="size-3.5" aria-hidden />
              {t("dashboard.openRequests", { count: fmtNum(p.openRequests, locale) })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ListChecks className="size-3.5" aria-hidden />
              {t("dashboard.activeTasks", { count: fmtNum(p.activeTasks, locale) })}
            </span>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

type Stat = { label: string; value: number; icon: LucideIcon; highlight?: boolean };

function StatCard({ stat, locale }: { stat: Stat; locale: Locale }) {
  const Icon = stat.icon;
  return (
    <Card className={cn(stat.highlight && "border-amber-400/60 bg-amber-50/60 dark:border-amber-400/30 dark:bg-amber-400/5")}>
      <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 p-4 pb-2 md:p-5 md:pb-2">
        <CardDescription className="leading-5">{stat.label}</CardDescription>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </CardHeader>
      <CardContent className="p-4 pt-0 md:p-5 md:pt-0">
        <div className="text-2xl font-bold tabular-nums md:text-3xl">{fmtNum(stat.value, locale)}</div>
      </CardContent>
    </Card>
  );
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="text-sm leading-6 text-muted-foreground">{description}</p>}
    </div>
  );
}
