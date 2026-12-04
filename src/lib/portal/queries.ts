import "server-only";
import { and, asc, desc, eq, inArray, isNull, notInArray, or, sql, type SQL } from "drizzle-orm";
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

  const rc = new Map(reqCounts.map((r) => [r.projectId, r.n]));
  const tc = new Map(taskCounts.map((r) => [r.projectId, r.n]));
  return projects.map((p) => ({ ...p, openRequests: rc.get(p.id) ?? 0, activeTasks: tc.get(p.id) ?? 0 }));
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
    const [waiting, recentTasks] = await Promise.all([
      listRequests(and(scope(schema.request.projectId), eq(schema.request.status, "needs_info")), 20),
      listTasks(scope(schema.task.projectId), 8),
    ]);
    return { waiting, recentTasks, review: [], myRequests: [], myTasks: [] };
  }

  // Staff see unassigned work and work assigned to them; admins see everything open.
  const reviewFilter =
    user.role === "admin"
      ? undefined
      : or(isNull(schema.request.assigneeId), eq(schema.request.assigneeId, user.id));

  const [review, myRequests, myTasks] = await Promise.all([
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
  return { waiting: [], recentTasks: [], review, myRequests, myTasks };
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

export async function timeline(target: { requestId?: string; taskId?: string }, includeInternal: boolean) {
  const cond = target.requestId
    ? eq(schema.event.requestId, target.requestId)
    : eq(schema.event.taskId, target.taskId!);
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
