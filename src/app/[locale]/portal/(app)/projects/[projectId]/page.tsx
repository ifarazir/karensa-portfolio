import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, notInArray, type SQL } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { BellRing, Columns3, FolderGit2, List, MailPlus, Plus, Trash2, Unlink, UserMinus, UserPlus, Users } from "lucide-react";
import ActionForm from "@/components/portal/ActionForm";
import GroupConnect from "@/components/portal/GroupConnect";
import LogoPicker from "@/components/portal/LogoPicker";
import { ActionButton, FormDialog } from "@/components/portal/dialogs";
import { AddResource, ResourceList } from "@/components/portal/Resources";
import { RequestRows, TaskRows } from "@/components/portal/Rows";
import { BoardSkeleton, MembersSkeleton, TableSkeleton } from "@/components/portal/skeletons";
import TaskBoard, { type BoardTask } from "@/components/portal/TaskBoard";
import { PanelPage } from "@/components/portal/shell/SiteHeader";
import SubmitButton from "@/components/portal/SubmitButton";
import { Badge, BrandMark, Empty, Field, initials, PageHeader, ProjectMark } from "@/components/portal/ui";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { asLocale, isTeam, requireProjectView, requireUser, type Locale } from "@/lib/portal/access";
import { addProjectMember, deleteProject, inviteUser, removeProjectMember, updateProject } from "@/lib/portal/actions/admin";
import { updateTaskStatus } from "@/lib/portal/actions/tasks";
import { disconnectTelegramGroup, sendTelegramGroupTest } from "@/lib/portal/actions/telegram-group";
import { db, schema } from "@/lib/portal/db";
import { PRIORITIES, PROJECT_STATUSES, TASK_STATUSES } from "@/lib/portal/db/schema";
import { fmtDate, fmtNum } from "@/lib/portal/format";
import { UUID_RE } from "@/lib/portal/form";
import { telegramConfigured } from "@/lib/portal/telegram-link";
import {
  brandOptions,
  listRequests,
  listResources,
  listTasks,
  logoUrl,
  projectIconUrl,
  projectMembers,
} from "@/lib/portal/queries";
import { cn } from "@/lib/utils";

const TABS = ["requests", "tasks", "resources", "members", "settings"] as const;
type Tab = (typeof TABS)[number];

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; projectId: string }>;
  searchParams: Promise<{ tab?: string; filter?: string; view?: string }>;
}) {
  const { locale: l, projectId } = await params;
  const locale = asLocale(l);
  if (!UUID_RE.test(projectId)) notFound();
  const user = await requireUser(locale);
  const access = await requireProjectView(user, projectId);
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
  if (!project) notFound();

  const t = await getTranslations({ locale, namespace: "portal" });
  const sp = await searchParams;
  const admin = user.role === "admin";
  const tabs = TABS.filter((x) => x !== "settings" || admin);
  const tab: Tab = (tabs as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "requests";
  const filter = sp.filter === "closed" || sp.filter === "all" ? sp.filter : "open";
  // The board is the default; the list is opt-in with ?view=list.
  const view = sp.view === "list" ? "list" : "board";
  const team = isTeam(user);
  const base = `/${locale}/portal/projects/${projectId}`;

  const [brand] = project.brandId
    ? await db.select().from(schema.brand).where(eq(schema.brand.id, project.brandId))
    : [];
  const brands = admin && tab === "settings" ? await brandOptions() : [];
  const ownIcon = projectIconUrl(project);
  const icon = projectIconUrl(project, brand);

  const crumbs = admin
    ? [{ label: t("nav.allProjects"), href: `/${locale}/portal/admin/projects` }, { label: project.name }]
    : [{ label: t("nav.dashboard"), href: `/${locale}/portal` }, { label: project.name }];

  return (
    <PanelPage locale={locale} crumbs={crumbs}>
      <PageHeader
        title={
          // The h1 resolves its own direction from the text; keep the icon on the page's start side.
          <span className="flex items-center gap-3" dir={locale === "fa" ? "rtl" : "ltr"}>
            <ProjectMark icon={icon} className="size-10" />
            <span className="min-w-0" dir="auto">{project.name}</span>
          </span>
        }
        description={
          brand || project.description ? (
            <>
              {brand && (
                <span className="mb-1 flex items-center gap-2 text-sm font-medium text-foreground">
                  <BrandMark name={brand.name} logo={logoUrl(brand)} className="size-6 rounded-md text-xs" />
                  {admin ? (
                    <Link href={`/${locale}/portal/admin/brands/${brand.id}`} className="hover:underline" dir="auto">
                      {brand.name}
                    </Link>
                  ) : (
                    <span dir="auto">{brand.name}</span>
                  )}
                </span>
              )}
              {project.description}
            </>
          ) : undefined
        }
        badges={
          project.status !== "active" ? (
            <Badge tone={project.status === "paused" ? "amber" : "muted"}>{t(`projectStatus.${project.status}`)}</Badge>
          ) : undefined
        }
        actions={
          <>
            {access.canManage && (
              <Button variant="outline" asChild>
                <Link href={`${base}/tasks/new`}>
                  <Plus aria-hidden />
                  {t("project.newTask")}
                </Link>
              </Button>
            )}
            <Button asChild>
              <Link href={`${base}/requests/new`}>
                <Plus aria-hidden />
                {t("project.newRequest")}
              </Link>
            </Button>
          </>
        }
      />

      {/* URL-driven tabs (server-filtered lists), styled as shadcn Tabs. */}
      <nav className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label={project.name}>
        <div className="inline-flex h-9 items-center rounded-lg bg-muted p-1 text-muted-foreground">
          {tabs.map((x) => (
            <Link
              key={x}
              href={`${base}?tab=${x}`}
              aria-current={tab === x ? "page" : undefined}
              className={cn(
                "inline-flex h-full items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                tab === x ? "bg-background text-foreground shadow" : "hover:text-foreground",
              )}
            >
              {t(`project.${x}`)}
            </Link>
          ))}
        </div>
      </nav>

      {/* Each tab streams on its own: the header and tab bar stay while the list loads.
          Keyed so switching tab, filter or view shows the skeleton instead of the old list. */}
      {tab === "requests" && (
        <Suspense key={`requests-${filter}`} fallback={<ListFallback />}>
          <RequestsTab projectId={projectId} locale={locale} team={team} filter={filter} base={base} />
        </Suspense>
      )}
      {tab === "tasks" && (
        <Suspense key={`tasks-${filter}-${view}`} fallback={<ListFallback board={view === "board"} toggle />}>
          <TasksTab projectId={projectId} locale={locale} filter={filter} view={view} base={base} canMove={access.canManage} />
        </Suspense>
      )}
      {tab === "resources" && (
        <Suspense key="resources" fallback={<TableSkeleton rows={4} />}>
          <ResourcesTab
            projectId={projectId}
            brand={brand ? { id: brand.id, name: brand.name } : null}
            locale={locale}
            team={team}
            canManage={access.canManage}
            admin={admin}
          />
        </Suspense>
      )}
      {tab === "members" && (
        <Suspense key="members" fallback={<MembersSkeleton />}>
          <MembersTab
            projectId={projectId}
            locale={locale}
            admin={admin}
            group={
              access.canManage
                ? { chatId: project.telegramGroupChatId, title: project.telegramGroupTitle, linkedAt: project.telegramGroupLinkedAt }
                : null
            }
          />
        </Suspense>
      )}
      {tab === "settings" && admin && (
        <>
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle className="text-base">{t("project.settings")}</CardTitle>
              <CardDescription>{t("project.settingsLead")}</CardDescription>
            </CardHeader>
            <ActionForm
              action={updateProject}
              errorNs="portal.project.errors"
              successText={t("project.settingsSaved")}
              errorClassName="mx-6 mb-6 w-auto"
            >
              {/* Keyed on updatedAt: React resets a form after its action, so remount the fields from the
                  saved values. Only the fields: remounting the form itself would drop its success toast. */}
              <CardContent key={project.updatedAt.getTime()} className="grid gap-4">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="projectId" value={projectId} />
                <Field label={t("project.icon")} optional={t("common.optional")}>
                  <LogoPicker
                    current={ownIcon}
                    id="ps-icon"
                    name="icon"
                    removeName="removeIcon"
                    labels={{ choose: t("project.chooseIcon"), hint: t("project.iconHint"), remove: t("project.removeIcon") }}
                  />
                </Field>
                <Field label={t("project.name")} htmlFor="ps-name">
                  <Input id="ps-name" name="name" required maxLength={120} defaultValue={project.name} />
                </Field>
                <Field label={t("project.description")} htmlFor="ps-description">
                  <Textarea id="ps-description" name="description" rows={3} maxLength={1000} defaultValue={project.description ?? ""} />
                </Field>
                <Field label={t("project.brand")} htmlFor="ps-brand" hint={t("project.brandHint")} className="sm:max-w-xs">
                  <NativeSelect id="ps-brand" name="brandId" defaultValue={project.brandId ?? ""}>
                    <option value="">{t("brand.none")}</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label={t("project.status")} htmlFor="ps-status" className="sm:max-w-xs">
                  <NativeSelect id="ps-status" name="status" defaultValue={project.status}>
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>{t(`projectStatus.${s}`)}</option>
                    ))}
                  </NativeSelect>
                </Field>
              </CardContent>
              <CardFooter className="justify-end border-t pt-6">
                <SubmitButton>{t("common.save")}</SubmitButton>
              </CardFooter>
            </ActionForm>
          </Card>

          <Card className="max-w-2xl border-destructive/40">
            <CardHeader>
              <CardTitle className="text-base">{t("project.delete")}</CardTitle>
              <CardDescription className="leading-6">{t("project.deleteLead")}</CardDescription>
            </CardHeader>
            <CardFooter className="justify-end border-t pt-6">
              <FormDialog
                trigger={{ label: t("project.delete"), icon: <Trash2 aria-hidden />, variant: "destructive" }}
                title={t("project.deleteConfirm", { name: project.name })}
                description={project.externalId ? t("project.deletePlatformWarning") : t("project.deleteWarning")}
                action={deleteProject}
                errorNs="portal.project.errors"
                submitLabel={t("project.deleteForever")}
                submitVariant="danger"
                cancelLabel={t("common.cancel")}
              >
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="projectId" value={projectId} />
                <Field label={t("project.deleteTypeName")} htmlFor="pd-name" hint={<bdi>{project.name}</bdi>}>
                  <Input id="pd-name" name="confirmName" required maxLength={200} autoComplete="off" />
                </Field>
              </FormDialog>
            </CardFooter>
          </Card>
        </>
      )}
    </PanelPage>
  );
}

/** Filter chips (and the list/board toggle) over a table or board skeleton. */
function ListFallback({ board = false, toggle = false }: { board?: boolean; toggle?: boolean }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-44 rounded-md" />
        {toggle && <Skeleton className="h-8 w-36 rounded-md" />}
      </div>
      {board ? <BoardSkeleton /> : <TableSkeleton rows={6} />}
    </div>
  );
}

async function FilterBar({ base, tab, filter, locale }: { base: string; tab: string; filter: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal.project" });
  const items = [
    ["open", t("filterOpen")],
    ["closed", t("filterClosed")],
    ["all", t("filterAll")],
  ] as const;
  return (
    <div className="inline-flex self-start rounded-md border bg-background p-0.5 shadow-sm" role="group">
      {items.map(([key, label]) => (
        <Link
          key={key}
          href={`${base}?tab=${tab}${tab === "tasks" ? "&view=list" : ""}&filter=${key}`}
          aria-current={filter === key ? "true" : undefined}
          className={cn(
            "inline-flex h-7 items-center rounded px-3 text-xs font-medium transition-colors",
            filter === key ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

async function RequestsTab({
  projectId,
  locale,
  team,
  filter,
  base,
}: {
  projectId: string;
  locale: Locale;
  team: boolean;
  filter: string;
  base: string;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const open = ["submitted", "in_review", "needs_info"] as const;
  let where: SQL | undefined = eq(schema.request.projectId, projectId);
  if (filter === "open") where = and(where, inArray(schema.request.status, [...open]));
  if (filter === "closed") where = and(where, notInArray(schema.request.status, [...open]));
  const rows = await listRequests(where);
  return (
    <div className="flex flex-col gap-4">
      <FilterBar base={base} tab="requests" filter={filter} locale={locale} />
      <RequestRows rows={rows} locale={locale} team={team} emptyText={t("project.noRequests")} />
    </div>
  );
}

async function ViewToggle({ base, filter, view, locale }: { base: string; filter: string; view: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "portal.project" });
  const items = [
    ["board", t("viewBoard"), Columns3, `${base}?tab=tasks`],
    ["list", t("viewList"), List, `${base}?tab=tasks&view=list&filter=${filter}`],
  ] as const;
  return (
    <div className="inline-flex rounded-md border bg-background p-0.5 shadow-sm" role="group" aria-label={t("view")}>
      {items.map(([key, label, Icon, href]) => (
        <Link
          key={key}
          href={href}
          aria-current={view === key ? "true" : undefined}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors [&_svg]:size-3.5",
            view === key ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon aria-hidden />
          {label}
        </Link>
      ))}
    </div>
  );
}

async function TasksTab({
  projectId,
  locale,
  filter,
  view,
  base,
  canMove,
}: {
  projectId: string;
  locale: Locale;
  filter: string;
  view: "list" | "board";
  base: string;
  canMove: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });

  if (view === "board") {
    // The board always shows every status, so it ignores the open/closed filter.
    const rows = await listTasks(eq(schema.task.projectId, projectId));
    const tasks: BoardTask[] = rows.map((r) => ({
      id: r.id,
      ref: `T-${fmtNum(r.number, locale)}`,
      title: r.title,
      status: r.status,
      priority: r.priority,
      assignee: r.assigneeName ?? t("common.unassigned"),
      due: r.dueDate ? fmtDate(r.dueDate, locale) : null,
    }));
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{canMove ? null : t("board.readOnly")}</p>
          <ViewToggle base={base} filter={filter} view={view} locale={locale} />
        </div>
        <TaskBoard
          tasks={tasks}
          statuses={[...TASK_STATUSES]}
          locale={locale}
          canMove={canMove}
          updateTaskStatus={updateTaskStatus}
          labels={{
            statuses: Object.fromEntries(TASK_STATUSES.map((s) => [s, t(`taskStatus.${s}`)])),
            priorities: Object.fromEntries(PRIORITIES.map((p) => [p, t(`priority.${p}`)])),
            empty: t("board.empty"),
            moved: t.raw("board.moved"),
            moveFailed: t("board.moveFailed"),
            notAllowed: t.raw("board.notAllowed"),
            instructions: t("board.instructions"),
            picked: t.raw("board.picked"),
            over: t.raw("board.over"),
            dropped: t.raw("board.dropped"),
            cancelled: t.raw("board.cancelled"),
          }}
        />
      </div>
    );
  }

  let where: SQL | undefined = eq(schema.task.projectId, projectId);
  if (filter === "open") where = and(where, notInArray(schema.task.status, ["done"]));
  if (filter === "closed") where = and(where, eq(schema.task.status, "done"));
  const rows = await listTasks(where);
  // Group by status in workflow order.
  const order = new Map(TASK_STATUSES.map((s, i) => [s, i]));
  rows.sort((a, b) => (order.get(a.status) ?? 0) - (order.get(b.status) ?? 0));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterBar base={base} tab="tasks" filter={filter} locale={locale} />
        <ViewToggle base={base} filter={filter} view={view} locale={locale} />
      </div>
      <TaskRows rows={rows} locale={locale} emptyText={t("project.noTasks")} />
    </div>
  );
}

async function ResourcesTab({
  projectId,
  brand,
  locale,
  team,
  canManage,
  admin,
}: {
  projectId: string;
  brand: { id: string; name: string } | null;
  locale: Locale;
  team: boolean;
  canManage: boolean;
  admin: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "portal.resource" });
  const [own, fromBrand] = await Promise.all([
    listResources({ projectId }, team),
    brand ? listResources({ brandId: brand.id }, team) : [],
  ]);
  const add = canManage ? <AddResource owner={{ projectId }} locale={locale} /> : null;

  if (own.length === 0 && fromBrand.length === 0) {
    return (
      <Empty icon={FolderGit2} title={t("empty")} action={add}>
        {canManage ? t("emptyLeadTeam") : t("emptyLeadClient")}
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
          {add}
        </div>
        {own.length > 0 ? (
          <ResourceList resources={own} locale={locale} manage={canManage} />
        ) : (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{t("noOwn")}</p>
        )}
      </div>
      {brand && fromBrand.length > 0 && (
        <div className="flex flex-col gap-4 border-t pt-6">
          <div>
            <h2 className="text-base font-semibold">
              {admin ? (
                <Link href={`/${locale}/portal/admin/brands/${brand.id}`} className="hover:underline">
                  {t("fromBrand", { name: brand.name })}
                </Link>
              ) : (
                t("fromBrand", { name: brand.name })
              )}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{admin ? t("fromBrandLeadAdmin") : t("fromBrandLead")}</p>
          </div>
          <ResourceList resources={fromBrand} locale={locale} />
        </div>
      )}
    </div>
  );
}

type GroupInfo = { chatId: string | null; title: string | null; linkedAt: Date | null };

/** The project's Telegram group, for the people who manage the project. */
async function TelegramGroupCard({ projectId, locale, group }: { projectId: string; locale: Locale; group: GroupInfo }) {
  const t = await getTranslations({ locale, namespace: "portal" });
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("projectGroup.title")}</CardTitle>
        <CardDescription className="leading-6">{t("projectGroup.lead")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!telegramConfigured() ? (
          <p className="text-sm text-muted-foreground">{t("projectGroup.notConfigured")}</p>
        ) : group.chatId ? (
          <>
            <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Users className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" dir="auto">{group.title ?? t("projectGroup.untitled")}</p>
                {group.linkedAt && (
                  <p className="text-xs text-muted-foreground">{t("projectGroup.linkedSince", { date: fmtDate(group.linkedAt, locale) })}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                action={sendTelegramGroupTest}
                fields={{ locale, projectId }}
                successText={t("projectGroup.testSent")}
                errorTexts={{ unlinked: t("projectGroup.testUnlinked"), generic: t("projectGroup.testFailed") }}
                trigger={{ label: t("projectGroup.test"), icon: <BellRing aria-hidden />, variant: "outline", size: "sm" }}
              />
              <GroupConnect projectId={projectId} locale={locale} relink />
              <ActionButton
                action={disconnectTelegramGroup}
                fields={{ locale, projectId }}
                successText={t("projectGroup.unlinked")}
                trigger={{
                  label: t("projectGroup.unlink"),
                  icon: <Unlink aria-hidden />,
                  variant: "ghost",
                  size: "sm",
                  className: "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
                }}
                confirm={{
                  title: t("projectGroup.unlinkConfirm"),
                  description: t("projectGroup.unlinkLead"),
                  confirmLabel: t("projectGroup.unlink"),
                  cancelLabel: t("common.cancel"),
                  destructive: true,
                }}
              />
            </div>
          </>
        ) : (
          <>
            <ol className={cn("grid gap-1 ps-5 text-sm leading-6 text-muted-foreground", locale === "fa" ? "list-[persian]" : "list-decimal")}>
              <li>{t("projectGroup.step1")}</li>
              <li>{t("projectGroup.step2")}</li>
              <li>{t("projectGroup.step3")}</li>
            </ol>
            <GroupConnect projectId={projectId} locale={locale} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

async function MembersTab({
  projectId,
  locale,
  admin,
  group,
}: {
  projectId: string;
  locale: Locale;
  admin: boolean;
  group: GroupInfo | null;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  const members = await projectMembers(projectId);
  const clients = members.filter((m) => m.role === "client");
  const teamMembers = members.filter((m) => m.role !== "client");
  const candidates = admin
    ? (
        await db
          .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
          .from(schema.user)
          .where(eq(schema.user.active, true))
          .orderBy(asc(schema.user.name))
      ).filter((u) => u.role !== "admin" && !members.some((m) => m.id === u.id))
    : [];

  const section = (title: string, list: typeof members) => (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">{t("project.noMembers")}</p>
        ) : (
          <ul className="divide-y">
            {list.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <Avatar className="size-9 rounded-lg">
                  <AvatarFallback className="rounded-lg text-xs font-semibold">{initials(m.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{m.name}</span>
                    {!m.active && <Badge tone="red">{t("users.inactive")}</Badge>}
                  </div>
                  {admin && <div className="truncate rtl:text-end text-xs text-muted-foreground" dir="ltr">{m.email}</div>}
                </div>
                {admin && (
                  <ActionButton
                    action={removeProjectMember}
                    fields={{ locale, projectId, userId: m.id }}
                    successText={t("project.memberRemoved")}
                    trigger={{
                      label: <span className="sr-only sm:not-sr-only">{t("project.removeMember")}</span>,
                      icon: <UserMinus aria-hidden />,
                      variant: "ghost",
                      size: "sm",
                      className: "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
                    }}
                    confirm={{
                      title: t("project.removeMemberConfirm", { name: m.name }),
                      description: t("project.removeMemberLead"),
                      confirmLabel: t("project.removeMember"),
                      cancelLabel: t("common.cancel"),
                      destructive: true,
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="flex flex-col gap-4">
      {admin && (
        <div className="flex flex-wrap gap-2">
          {candidates.length > 0 && (
            <FormDialog
              trigger={{ label: t("project.addMember"), icon: <UserPlus aria-hidden />, variant: "outline" }}
              title={t("project.addMember")}
              action={addProjectMember}
              plain
              successText={t("project.memberAdded")}
              submitLabel={t("common.add")}
              cancelLabel={t("common.cancel")}
            >
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="projectId" value={projectId} />
              <Field label={t("project.addExisting")} htmlFor="pm-user">
                <NativeSelect id="pm-user" name="userId" required defaultValue="">
                  <option value="" disabled>{t("project.chooseUser")}</option>
                  {candidates.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {t(`role.${u.role}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </FormDialog>
          )}
          <FormDialog
            trigger={{ label: t("users.inviteButton"), icon: <MailPlus aria-hidden />, variant: "outline" }}
            title={t("users.invite")}
            description={t("project.inviteLead")}
            action={inviteUser}
            errorNs="portal.users.errors"
            successText={t("users.inviteSent")}
            successTexts={{ added: t("users.added") }}
            submitLabel={t("users.sendInvite")}
            cancelLabel={t("common.cancel")}
          >
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="projectIds" value={projectId} />
            <Field label={t("users.email")} htmlFor="pi-email">
              <Input id="pi-email" name="email" type="email" required dir="ltr" />
            </Field>
            <Field label={t("users.name")} htmlFor="pi-name" optional={t("common.optional")}>
              <Input id="pi-name" name="name" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("users.role")} htmlFor="pi-role">
                <NativeSelect id="pi-role" name="role" defaultValue="client">
                  <option value="client">{t("role.client")}</option>
                  <option value="staff">{t("role.staff")}</option>
                </NativeSelect>
              </Field>
              <Field label={t("users.language")} htmlFor="pi-locale">
                <NativeSelect id="pi-locale" name="inviteLocale" defaultValue={locale}>
                  <option value="fa">فارسی</option>
                  <option value="en">English</option>
                </NativeSelect>
              </Field>
            </div>
          </FormDialog>
        </div>
      )}
      {members.length === 0 && !admin ? (
        <Empty icon={Users}>{t("project.noMembers")}</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {section(t("project.teamMembers"), teamMembers)}
          {section(t("project.clientMembers"), clients)}
        </div>
      )}
      {group && <TelegramGroupCard projectId={projectId} locale={locale} group={group} />}
    </div>
  );
}
