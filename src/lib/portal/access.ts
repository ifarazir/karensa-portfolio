import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "./auth";
import { db, schema } from "./db";
import type { Resource, User } from "./db/schema";

export type Locale = "fa" | "en";

export function asLocale(value: unknown): Locale {
  return value === "en" ? "en" : "fa";
}

/** The signed-in, active user, read fresh from the database. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const [u] = await db.select().from(schema.user).where(eq(schema.user.id, session.user.id));
  if (!u || !u.active) return null;
  return u;
});

export async function requireUser(locale: Locale): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect(`/${locale}/portal/login`);
  return u;
}

export async function requireAdmin(locale: Locale): Promise<User> {
  const u = await requireUser(locale);
  if (u.role !== "admin") notFound();
  return u;
}

export function isTeam(u: Pick<User, "role">) {
  return u.role === "admin" || u.role === "staff";
}

export type ProjectAccess = { canView: boolean; canManage: boolean };

/**
 * Admins see and manage every project. Staff manage the projects they are
 * members of. Clients see the projects they are members of.
 */
export const projectAccess = cache(
  async (u: User, projectId: string): Promise<ProjectAccess> => {
    if (u.role === "admin") return { canView: true, canManage: true };
    const [m] = await db
      .select()
      .from(schema.projectMember)
      .where(
        and(eq(schema.projectMember.projectId, projectId), eq(schema.projectMember.userId, u.id)),
      );
    if (!m) return { canView: false, canManage: false };
    return { canView: true, canManage: u.role === "staff" };
  },
);

export async function requireProjectView(u: User, projectId: string) {
  const access = await projectAccess(u, projectId);
  if (!access.canView) notFound();
  return access;
}

export async function requireProjectManage(u: User, projectId: string) {
  const access = await projectAccess(u, projectId);
  if (!access.canManage) notFound();
  return access;
}

/**
 * Whether `u` sees a resource: through its project, or for a brand resource
 * through a project of that brand they belong to. Internal ones are the team's.
 */
export async function canViewResource(u: User, r: Pick<Resource, "projectId" | "brandId" | "internal">) {
  if (r.internal && !isTeam(u)) return false;
  if (r.projectId) return (await projectAccess(u, r.projectId)).canView;
  if (!r.brandId) return false;
  if (u.role === "admin") return true;
  const [member] = await db
    .select({ id: schema.project.id })
    .from(schema.project)
    .innerJoin(schema.projectMember, eq(schema.projectMember.projectId, schema.project.id))
    .where(and(eq(schema.project.brandId, r.brandId), eq(schema.projectMember.userId, u.id)))
    .limit(1);
  return Boolean(member);
}

/** Project ids the user can see; null means all (admin). */
export async function visibleProjectIds(u: User): Promise<string[] | null> {
  if (u.role === "admin") return null;
  const rows = await db
    .select({ id: schema.projectMember.projectId })
    .from(schema.projectMember)
    .where(eq(schema.projectMember.userId, u.id));
  return rows.map((r) => r.id);
}

/** Team members (admins + staff on the project) who can be assigned work. */
export async function assignableUsers(projectId: string) {
  const admins = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
    .from(schema.user)
    .where(and(eq(schema.user.role, "admin"), eq(schema.user.active, true)));
  const staff = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
    .from(schema.projectMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.projectMember.userId))
    .where(
      and(
        eq(schema.projectMember.projectId, projectId),
        eq(schema.user.role, "staff"),
        eq(schema.user.active, true),
      ),
    );
  return [...staff, ...admins];
}
