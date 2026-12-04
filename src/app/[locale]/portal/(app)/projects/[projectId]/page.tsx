import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, notInArray, type SQL } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import ActionForm from "@/components/portal/ActionForm";
import { RequestRows, TaskRows } from "@/components/portal/Rows";
import SubmitButton from "@/components/portal/SubmitButton";
import { Badge, Empty, PageHeader, SectionTitle } from "@/components/portal/ui";
import { asLocale, isTeam, requireProjectView, requireUser } from "@/lib/portal/access";
import { addProjectMember, inviteUser, removeProjectMember, updateProject } from "@/lib/portal/actions/admin";
import { db, schema } from "@/lib/portal/db";
import { PROJECT_STATUSES, TASK_STATUSES } from "@/lib/portal/db/schema";
import { listRequests, listTasks, projectMembers } from "@/lib/portal/queries";
import { UUID_RE } from "@/lib/portal/form";
import { cn } from "@/lib/utils";

const TABS = ["requests", "tasks", "members", "settings"] as const;
type Tab = (typeof TABS)[number];

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; projectId: string }>;
  searchParams: Promise<{ tab?: string; filter?: string }>;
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
  const team = isTeam(user);
  const base = `/${locale}/portal/projects/${projectId}`;

  return (
    <>
      <PageHeader
        eyebrow={
          project.status !== "active" ? <Badge tone="muted">{t(`projectStatus.${project.status}`)}</Badge> : undefined
        }
        title={project.name}
        lead={project.description}
        actions={
          <>
            {access.canManage && (
              <Link href={`${base}/tasks/new`} className="p-btn-outline">
                <Plus className="size-4" aria-hidden />
                {t("project.newTask")}
              </Link>
            )}
            <Link href={`${base}/requests/new`} className="p-btn">
              <Plus className="size-4" aria-hidden />
              {t("project.newRequest")}
            </Link>
          </>
        }
      />

      <nav className="mb-6 flex gap-1 no-scrollbar overflow-x-auto overflow-y-hidden border-b border-border" aria-label={project.name}>
        {tabs.map((x) => (
          <Link
            key={x}
            href={`${base}?tab=${x}`}
            aria-current={tab === x ? "page" : undefined}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === x ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`project.${x}`)}
          </Link>
        ))}
      </nav>

      {tab === "requests" && (
        <RequestsTab projectId={projectId} locale={locale} team={team} filter={filter} base={base} />
      )}
      {tab === "tasks" && <TasksTab projectId={projectId} locale={locale} filter={filter} base={base} />}
      {tab === "members" && <MembersTab projectId={projectId} locale={locale} admin={admin} />}
      {tab === "settings" && admin && (
        <form action={updateProject} className="p-card max-w-xl space-y-4 p-5">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="projectId" value={projectId} />
          <div>
            <label htmlFor="name" className="p-label">{t("project.name")}</label>
            <input id="name" name="name" required defaultValue={project.name} className="p-input" />
          </div>
          <div>
            <label htmlFor="description" className="p-label">{t("project.description")}</label>
            <textarea id="description" name="description" rows={3} defaultValue={project.description ?? ""} className="p-input" />
          </div>
          <div>
            <label htmlFor="status" className="p-label">{t("project.status")}</label>
            <select id="status" name="status" defaultValue={project.status} className="p-input">
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>{t(`projectStatus.${s}`)}</option>
              ))}
            </select>
          </div>
          <SubmitButton>{t("common.save")}</SubmitButton>
        </form>
      )}
    </>
  );
}

async function FilterBar({ base, tab, filter, locale }: { base: string; tab: string; filter: string; locale: string }) {
  const t = await getTranslations({ locale, namespace: "portal.project" });
  const items = [
    ["open", t("filterOpen")],
    ["closed", t("filterClosed")],
    ["all", t("filterAll")],
  ] as const;
  return (
    <div className="mb-4 flex gap-1.5">
      {items.map(([key, label]) => (
        <Link
          key={key}
          href={`${base}?tab=${tab}&filter=${key}`}
          aria-current={filter === key ? "true" : undefined}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium",
            filter === key ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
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
  locale: "fa" | "en";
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
    <>
      <FilterBar base={base} tab="requests" filter={filter} locale={locale} />
      <RequestRows rows={rows} locale={locale} team={team} emptyText={t("project.noRequests")} />
    </>
  );
}

async function TasksTab({
  projectId,
  locale,
  filter,
  base,
}: {
  projectId: string;
  locale: "fa" | "en";
  filter: string;
  base: string;
}) {
  const t = await getTranslations({ locale, namespace: "portal" });
  let where: SQL | undefined = eq(schema.task.projectId, projectId);
  if (filter === "open") where = and(where, notInArray(schema.task.status, ["done"]));
  if (filter === "closed") where = and(where, eq(schema.task.status, "done"));
  const rows = await listTasks(where);
  // Group by status in workflow order.
  const order = new Map(TASK_STATUSES.map((s, i) => [s, i]));
  rows.sort((a, b) => (order.get(a.status) ?? 0) - (order.get(b.status) ?? 0));
  return (
    <>
      <FilterBar base={base} tab="tasks" filter={filter} locale={locale} />
      <TaskRows rows={rows} locale={locale} emptyText={t("project.noTasks")} />
    </>
  );
}

async function MembersTab({ projectId, locale, admin }: { projectId: string; locale: "fa" | "en"; admin: boolean }) {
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

  const group = (title: string, list: typeof members) => (
    <section>
      <SectionTitle>{title}</SectionTitle>
      {list.length === 0 ? (
        <Empty>{t("project.noMembers")}</Empty>
      ) : (
        <div className="p-card divide-y divide-border">
          {list.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{m.name}</span>
                  {!m.active && <Badge tone="red">{t("users.inactive")}</Badge>}
                </div>
                {admin && <div className="truncate text-xs text-muted-foreground" dir="ltr">{m.email}</div>}
              </div>
              {admin && (
                <form action={removeProjectMember}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="projectId" value={projectId} />
                  <input type="hidden" name="userId" value={m.id} />
                  <SubmitButton variant="danger" className="px-3 py-1.5">{t("project.removeMember")}</SubmitButton>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-8">
        {group(t("project.teamMembers"), teamMembers)}
        {group(t("project.clientMembers"), clients)}
      </div>
      {admin && (
        <aside className="space-y-4">
          {candidates.length > 0 && (
            <form action={addProjectMember} className="p-card space-y-3 p-5">
              <SectionTitle>{t("project.addMember")}</SectionTitle>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="projectId" value={projectId} />
              <label htmlFor="userId" className="p-label">{t("project.addExisting")}</label>
              <select id="userId" name="userId" required className="p-input" defaultValue="">
                <option value="" disabled>{t("project.chooseUser")}</option>
                {candidates.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {t(`role.${u.role}`)}
                  </option>
                ))}
              </select>
              <SubmitButton className="w-full">{t("common.add")}</SubmitButton>
            </form>
          )}
          <ActionForm
            action={inviteUser}
            errorNs="portal.users.errors"
            successText={t("users.inviteSent")}
            successTexts={{ added: t("users.added") }}
            resetOnSuccess
            className="p-card space-y-3 p-5"
          >
            <SectionTitle>{t("project.inviteNew")}</SectionTitle>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="projectIds" value={projectId} />
            <div>
              <label htmlFor="pm-email" className="p-label">{t("users.email")}</label>
              <input id="pm-email" name="email" type="email" required dir="ltr" className="p-input" />
            </div>
            <div>
              <label htmlFor="pm-name" className="p-label">
                {t("users.name")} <span className="text-muted-foreground">({t("common.optional")})</span>
              </label>
              <input id="pm-name" name="name" className="p-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pm-role" className="p-label">{t("users.role")}</label>
                <select id="pm-role" name="role" defaultValue="client" className="p-input">
                  <option value="client">{t("role.client")}</option>
                  <option value="staff">{t("role.staff")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="pm-locale" className="p-label">{t("users.language")}</label>
                <select id="pm-locale" name="inviteLocale" defaultValue={locale} className="p-input">
                  <option value="fa">فارسی</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
            <SubmitButton className="w-full">{t("users.sendInvite")}</SubmitButton>
          </ActionForm>
        </aside>
      )}
    </div>
  );
}
