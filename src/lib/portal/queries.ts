import "server-only";
import { and, asc, desc, eq, inArray, isNull, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "./db";
import type { User } from "./db/schema";
import { visibleProjectIds } from "./access";

const OPEN_REQUEST = ["submitted", "in_review", "needs_info"] as const;
const CLOSED_TASK = ["done"] as const;

function inProjects(col: Parameters<typeof inArray>[0], ids: string[] | null): SQL | undefined {
  if (ids === null) return undefined;
  if (ids.length === 0) return sql`false`;
  return inArray(col, ids);
}

export async function projectsFor(user: User) {
  const ids = await visibleProjectIds(user);
  const projects = await db
    .select()
    .from(schema.project)
    .where(inProjects(schema.project.id, ids))
    .orderBy(asc(schema.project.status), desc(schema.project.updatedAt));
  if (projects.length === 0) return [];

  const pids = projects.map((p) => p.id);
  const reqCounts = await db
    .select({ projectId: schema.request.projectId, n: sql<number>`count(*)::int` })
    .from(schema.request)
    .where(and(inArray(schema.request.projectId, pids), inArray(schema.request.status, [...OPEN_REQUEST])))
    .groupBy(schema.request.projectId);
  const taskCounts = await db
    .select({ projectId: schema.task.projectId, n: sql<number>`count(*)::int` })
    .from(schema.task)
    .where(and(inArray(schema.task.projectId, pids), notInArray(schema.task.status, [...CLOSED_TASK])))
    .groupBy(schema.task.projectId);

  const brandIds = [...new Set(projects.map((p) => p.brandId).filter((b): b is string => Boolean(b)))];
  const platforms = [...new Set(projects.map(platformKey).filter((k): k is string => Boolean(k)))];
  const brands =
    brandIds.length || platforms.length
      ? await db
          .select({
            id: schema.brand.id,
            name: schema.brand.name,
            logoKey: schema.brand.logoKey,
            updatedAt: schema.brand.updatedAt,
            externalId: schema.brand.externalId,
          })
          .from(schema.brand)
          .where(or(inArray(schema.brand.id, brandIds), inArray(schema.brand.externalId, platforms)))
      : [];

  const rc = new Map(reqCounts.map((r) => [r.projectId, r.n]));
  const tc = new Map(taskCounts.map((r) => [r.projectId, r.n]));
  const bn = new Map(brands.map((b) => [b.id, b]));
  const platformBrand = new Map(brands.map((b) => [b.externalId, b]));
  const platformOf = (key: string | null) => {
    if (!key) return null;
    const b = platformBrand.get(key);
    return { key, name: b?.name ?? key, logo: b ? logoUrl(b) : null };
  };
  return projects.map((p) => ({
    ...p,
    platform: platformOf(platformKey(p)),
    brandName: p.brandId ? (bn.get(p.brandId)?.name ?? null) : null,
    icon: projectIconUrl(p, p.brandId ? bn.get(p.brandId) : null),
    openRequests: rc.get(p.id) ?? 0,
    activeTasks: tc.get(p.id) ?? 0,
  }));
}

export type ProjectRow = Awaited<ReturnType<typeof projectsFor>>[number];

/** The connected platform that created a project ("magnet" for "magnet:12"), or null for one made by hand. */
function platformKey(p: { externalId: string | null }) {
  return p.externalId?.split(":")[0] ?? null;
}

/**
 * Keeps the customers of a connected platform (MagnetFood's restaurants) out
 * of the team's own projects: those first, then one group per platform.
 */
export function splitByPlatform(projects: ProjectRow[]) {
  const own: ProjectRow[] = [];
  const platforms = new Map<string, NonNullable<ProjectRow["platform"]> & { projects: ProjectRow[] }>();
  for (const p of projects) {
    if (!p.platform) {
      own.push(p);
      continue;
    }
    const group = platforms.get(p.platform.key) ?? { ...p.platform, projects: [] };
    group.projects.push(p);
    platforms.set(p.platform.key, group);
  }
  return { own, platforms: [...platforms.values()] };
}

const assignee = alias(schema.user, "assignee");

const requestCols = {
  id: schema.request.id,
  number: schema.request.number,
  title: schema.request.title,
  type: schema.request.type,
  status: schema.request.status,
  priority: schema.request.priority,
  projectId: schema.request.projectId,
  projectName: schema.project.name,
  assigneeName: assignee.name,
  updatedAt: schema.request.updatedAt,
  createdAt: schema.request.createdAt,
};

const taskCols = {
  id: schema.task.id,
  number: schema.task.number,
  title: schema.task.title,
  status: schema.task.status,
  priority: schema.task.priority,
  projectId: schema.task.projectId,
  projectName: schema.project.name,
  assigneeName: assignee.name,
  dueDate: schema.task.dueDate,
  updatedAt: schema.task.updatedAt,
};

export type RequestRow = Awaited<ReturnType<typeof listRequests>>[number];
export type TaskRow = Awaited<ReturnType<typeof listTasks>>[number];

export async function listRequests(where: SQL | undefined, limit = 200) {
  return db
    .select(requestCols)
    .from(schema.request)
    .innerJoin(schema.project, eq(schema.project.id, schema.request.projectId))
    .leftJoin(assignee, eq(assignee.id, schema.request.assigneeId))
    .where(where)
    .orderBy(desc(schema.request.updatedAt))
    .limit(limit);
}

export async function listTasks(where: SQL | undefined, limit = 200) {
  return db
    .select(taskCols)
    .from(schema.task)
    .innerJoin(schema.project, eq(schema.project.id, schema.task.projectId))
    .leftJoin(assignee, eq(assignee.id, schema.task.assigneeId))
    .where(where)
    .orderBy(desc(schema.task.updatedAt))
    .limit(limit);
}

export async function dashboardFor(user: User) {
  const ids = await visibleProjectIds(user);
  const scope = (col: Parameters<typeof inArray>[0]) => inProjects(col, ids);

  if (user.role === "client") {
    const [waiting, toTest, recentTasks] = await Promise.all([
      listRequests(and(scope(schema.request.projectId), eq(schema.request.status, "needs_info")), 20),
      listTasks(and(scope(schema.task.projectId), eq(schema.task.status, "ready_for_test")), 20),
      listTasks(scope(schema.task.projectId), 8),
    ]);
    return { waiting, toTest, recentTasks, review: [], myRequests: [], myTasks: [], myToTest: [] };
  }

  // Staff see unassigned work and work assigned to them; admins see everything open.
  const reviewFilter =
    user.role === "admin"
      ? undefined
      : or(isNull(schema.request.assigneeId), eq(schema.request.assigneeId, user.id));

  const [review, myRequests, assigned] = await Promise.all([
    listRequests(
      and(scope(schema.request.projectId), inArray(schema.request.status, ["submitted", "in_review"]), reviewFilter),
      30,
    ),
    listRequests(
      and(scope(schema.request.projectId), eq(schema.request.assigneeId, user.id), eq(schema.request.status, "needs_info")),
      30,
    ),
    listTasks(
      and(scope(schema.task.projectId), eq(schema.task.assigneeId, user.id), notInArray(schema.task.status, [...CLOSED_TASK])),
      50,
    ),
  ]);
  // Ready-for-test tasks wait on the client, not on us: keep them apart.
  const myTasks = assigned.filter((t) => t.status !== "ready_for_test");
  const myToTest = assigned.filter((t) => t.status === "ready_for_test");
  return { waiting: [], toTest: [], recentTasks: [], review, myRequests, myTasks, myToTest };
}

/* ------------------------------ detail ------------------------------ */

export async function userNames(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unique.length === 0) return new Map<string, { name: string; role: string }>();
  const rows = await db
    .select({ id: schema.user.id, name: schema.user.name, role: schema.user.role })
    .from(schema.user)
    .where(inArray(schema.user.id, unique));
  return new Map(rows.map((r) => [r.id, { name: r.name, role: r.role }]));
}

/**
 * Events of a request, a task, or both. A task made from a request passes both,
 * so the request's history and conversation carry over to the task.
 */
export async function timeline(target: { requestId?: string | null; taskId?: string }, includeInternal: boolean) {
  const conds = [
    target.requestId ? eq(schema.event.requestId, target.requestId) : undefined,
    target.taskId ? eq(schema.event.taskId, target.taskId) : undefined,
  ].filter((c) => c !== undefined);
  if (conds.length === 0) return [];
  const cond = conds.length === 1 ? conds[0] : or(...conds)!;
  const events = await db
    .select()
    .from(schema.event)
    .where(includeInternal ? cond : and(cond, eq(schema.event.internal, false)))
    .orderBy(asc(schema.event.createdAt));

  const eventIds = events.map((e) => e.id);
  const files = eventIds.length
    ? await db.select().from(schema.attachment).where(inArray(schema.attachment.eventId, eventIds))
    : [];
  const filesByEvent = new Map<string, typeof files>();
  for (const f of files) {
    const list = filesByEvent.get(f.eventId!) ?? [];
    list.push(f);
    filesByEvent.set(f.eventId!, list);
  }

  const names = await userNames([...events.map((e) => e.actorId), ...events.map((e) => e.meta?.assigneeId)]);
  return events.map((e) => ({
    ...e,
    actor: e.actorId ? names.get(e.actorId) ?? null : null,
    assignee: e.meta?.assigneeId ? names.get(e.meta.assigneeId) ?? null : null,
    files: filesByEvent.get(e.id) ?? [],
  }));
}

export type TimelineItem = Awaited<ReturnType<typeof timeline>>[number];

/** Files attached directly to a request or task (not to a comment or an answer). */
export async function directFiles(target: { requestId?: string; taskId?: string }) {
  const cond = target.requestId
    ? eq(schema.attachment.requestId, target.requestId)
    : eq(schema.attachment.taskId, target.taskId!);
  return db
    .select()
    .from(schema.attachment)
    .where(and(cond, isNull(schema.attachment.eventId), isNull(schema.attachment.roundId)))
    .orderBy(asc(schema.attachment.createdAt));
}

export async function roundsOf(requestId: string) {
  const rounds = await db
    .select()
    .from(schema.requestRound)
    .where(eq(schema.requestRound.requestId, requestId))
    .orderBy(asc(schema.requestRound.position));
  const files = rounds.length
    ? await db
        .select()
        .from(schema.attachment)
        .where(inArray(schema.attachment.roundId, rounds.map((r) => r.id)))
    : [];
  const names = await userNames(rounds.flatMap((r) => [r.sentById, r.answeredById]));
  return rounds.map((r) => ({
    ...r,
    sentBy: r.sentById ? names.get(r.sentById)?.name ?? null : null,
    answeredBy: r.answeredById ? names.get(r.answeredById)?.name ?? null : null,
    files: files.filter((f) => f.roundId === r.id),
  }));
}

/** Requests of the same project that can still be merged into `requestId`. */
export async function mergeCandidates(requestId: string, projectId: string) {
  return db
    .select({ id: schema.request.id, number: schema.request.number, title: schema.request.title })
    .from(schema.request)
    .where(
      and(
        eq(schema.request.projectId, projectId),
        ne(schema.request.id, requestId),
        notInArray(schema.request.status, ["converted", "merged"]),
      ),
    )
    .orderBy(asc(schema.request.number));
}

export async function projectMembers(projectId: string) {
  return db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      role: schema.user.role,
      active: schema.user.active,
    })
    .from(schema.projectMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.projectMember.userId))
    .where(eq(schema.projectMember.projectId, projectId))
    .orderBy(asc(schema.user.name));
}

/* ------------------------------ brands ------------------------------ */

/** Logo URL with a version so a replaced logo isn't served from cache. */
/**
 * The project's icon, or its brand's logo when it has none (the icon route
 * serves that too). Pass `brand` to get the fallback.
 */
export function projectIconUrl(
  p: { id: string; iconKey: string | null; updatedAt: Date },
  brand?: { logoKey: string | null; updatedAt: Date } | null,
) {
  if (p.iconKey) return `/api/portal/projects/${p.id}/icon?v=${p.updatedAt.getTime()}`;
  if (brand?.logoKey) return `/api/portal/projects/${p.id}/icon?v=b${brand.updatedAt.getTime()}`;
  return null;
}

export function logoUrl(b: { id: string; logoKey: string | null; updatedAt: Date }) {
  return b.logoKey ? `/api/portal/brands/${b.id}/logo?v=${b.updatedAt.getTime()}` : null;
}

export async function listBrands() {
  const brands = await db.select().from(schema.brand).orderBy(asc(schema.brand.name));
  if (brands.length === 0) return [];
  const counts = await db
    .select({
      brandId: schema.project.brandId,
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${schema.project.status} = 'active')::int`,
    })
    .from(schema.project)
    .where(inArray(schema.project.brandId, brands.map((b) => b.id)))
    .groupBy(schema.project.brandId);
  const byBrand = new Map(counts.map((c) => [c.brandId, c]));
  return brands.map((b) => ({
    ...b,
    logo: logoUrl(b),
    projects: byBrand.get(b.id)?.total ?? 0,
    activeProjects: byBrand.get(b.id)?.active ?? 0,
  }));
}

/** Brand options for project forms. */
export async function brandOptions() {
  return db.select({ id: schema.brand.id, name: schema.brand.name }).from(schema.brand).orderBy(asc(schema.brand.name));
}

/** A brand with its projects and each project's client and team members. */
export async function brandDetail(brandId: string) {
  const [brand] = await db.select().from(schema.brand).where(eq(schema.brand.id, brandId));
  if (!brand) return null;
  const projects = await db
    .select()
    .from(schema.project)
    .where(eq(schema.project.brandId, brandId))
    .orderBy(asc(schema.project.status), desc(schema.project.updatedAt));
  const members = projects.length
    ? await db
        .select({
          projectId: schema.projectMember.projectId,
          id: schema.user.id,
          name: schema.user.name,
          role: schema.user.role,
        })
        .from(schema.projectMember)
        .innerJoin(schema.user, eq(schema.user.id, schema.projectMember.userId))
        .where(inArray(schema.projectMember.projectId, projects.map((p) => p.id)))
        .orderBy(asc(schema.user.name))
    : [];
  return {
    brand: { ...brand, logo: logoUrl(brand) },
    projects: projects.map((p) => ({
      ...p,
      icon: projectIconUrl(p, brand),
      clients: members.filter((m) => m.projectId === p.id && m.role === "client"),
      team: members.filter((m) => m.projectId === p.id && m.role !== "client"),
    })),
  };
}

/** Everyone who can be on a brand's standing team, and who is (see brandStaff). */
export async function brandStaffOptions(brandId: string) {
  const [people, current] = await Promise.all([
    db
      .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
      .from(schema.user)
      .where(and(eq(schema.user.role, "staff"), eq(schema.user.active, true)))
      .orderBy(asc(schema.user.name)),
    db.select({ userId: schema.brandStaff.userId }).from(schema.brandStaff).where(eq(schema.brandStaff.brandId, brandId)),
  ]);
  const on = new Set(current.map((c) => c.userId));
  return people.map((p) => ({ ...p, member: on.has(p.id) }));
}

/** Resources of a project or a brand, grouped by kind in the caller; internal ones only for the team. */
export async function listResources(owner: { projectId: string } | { brandId: string }, includeInternal: boolean) {
  const ownerCond =
    "projectId" in owner ? eq(schema.resource.projectId, owner.projectId) : eq(schema.resource.brandId, owner.brandId);
  return db
    .select()
    .from(schema.resource)
    .where(includeInternal ? ownerCond : and(ownerCond, eq(schema.resource.internal, false)))
    .orderBy(asc(schema.resource.createdAt));
}
