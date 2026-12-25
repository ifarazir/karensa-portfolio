"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { requireAdmin } from "../access";
import { db, schema } from "../db";
import { PROJECT_STATUSES, USER_ROLES } from "../db/schema";
import { localeOf, oneOf, optStr, str, uuid, UUID_RE, type FormState } from "../form";
import { notifyAddedToProject, notifyInvite } from "../notify";
import { filesFrom, LogoError, removeStored, saveImage } from "../storage";
import { sayUnlinked } from "../telegram-group";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITE_DAYS = 7;

function refresh() {
  revalidatePath("/[locale]/portal", "layout");
}

/* ---------------------------- projects ---------------------------- */

/**
 * The icon change a project form asks for: a new file, removal (removeIcon),
 * or undefined to keep the current one. Throws LogoError for a bad file.
 */
async function iconChange(form: FormData): Promise<{ iconKey: string | null; iconType: string | null } | undefined> {
  const [file] = filesFrom(form, "icon");
  if (file) {
    const saved = await saveImage(file, "projects");
    return { iconKey: saved.key, iconType: saved.type };
  }
  if (form.get("removeIcon") === "on") return { iconKey: null, iconType: null };
  return undefined;
}

export async function createProject(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const name = str(form, "name", 120);
  if (!name) return { error: "name_required" };
  let icon: Awaited<ReturnType<typeof iconChange>>;
  try {
    icon = await iconChange(form);
  } catch (e) {
    if (e instanceof LogoError) return { error: e.code };
    throw e;
  }
  const [p] = await db
    .insert(schema.project)
    .values({ name, description: optStr(form, "description", 1000), brandId: await brandIdOf(form), ...icon })
    .returning();
  refresh();
  redirect(`/${locale}/portal/projects/${p.id}?tab=members`);
}

export async function updateProject(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const id = uuid(form, "projectId");
  const name = str(form, "name", 120);
  if (!name) return { error: "name_required" };
  const [current] = await db.select().from(schema.project).where(eq(schema.project.id, id));
  if (!current) return { error: "not_found" };
  let icon: Awaited<ReturnType<typeof iconChange>>;
  try {
    icon = await iconChange(form);
  } catch (e) {
    if (e instanceof LogoError) return { error: e.code };
    throw e;
  }
  await db
    .update(schema.project)
    .set({
      name,
      description: optStr(form, "description", 1000),
      status: oneOf(str(form, "status"), PROJECT_STATUSES, "active"),
      brandId: await brandIdOf(form),
      ...icon,
      updatedAt: new Date(),
    })
    .where(eq(schema.project.id, id));
  if (icon && current.iconKey) await removeStored(current.iconKey);
  refresh();
  return { ok: "saved" };
}

/** A typed name compared loosely: spaces, half-spaces, letter case and Arabic ي/ك don't matter. */
function looseName(name: string) {
  return name
    .normalize("NFKC")
    .replace(/[\s\u200c\u200d\u200e\u200f]/g, "")
    .replace(/[\u064a\u0649]/g, "\u06cc")
    .replace(/\u0643/g, "\u06a9")
    .toLowerCase();
}

/**
 * Deletes a project for good, with its requests, tasks, comments, resources
 * and files (the rows go by cascade). The admin has to type its name. A
 * platform's project can come back: the platform creates a new, empty one the
 * next time its customer needs it (integrations/magnet.ts).
 */
export async function deleteProject(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const id = uuid(form, "projectId");
  const typed = looseName(str(form, "confirmName", 200));

  const res = await db.transaction(async (tx) => {
    // Locked, so nothing can be filed or uploaded to it between listing its files and deleting it.
    const [project] = await tx.select().from(schema.project).where(eq(schema.project.id, id)).for("update");
    if (!project) return { error: "not_found" };
    if (typed !== looseName(project.name)) return { error: "name_mismatch" };

    const attachments = await tx
      .select({ key: schema.attachment.storageKey })
      .from(schema.attachment)
      .where(eq(schema.attachment.projectId, id));
    const resources = await tx
      .select({ key: schema.resource.fileKey })
      .from(schema.resource)
      .where(eq(schema.resource.projectId, id));

    // An open invitation still naming the project would fail when it is accepted.
    await tx
      .update(schema.invitation)
      .set({ projectIds: sql`${schema.invitation.projectIds} - ${id}::text` })
      .where(sql`${schema.invitation.projectIds} @> ${JSON.stringify([id])}::jsonb`);
    await tx.delete(schema.project).where(eq(schema.project.id, id));
    // The platform's people exist only to sign what they sent in this project.
    if (project.externalId) {
      await tx.delete(schema.user).where(sql`starts_with(${schema.user.externalId}, ${`${project.externalId}:`})`);
    }
    return { project, keys: [project.iconKey, ...attachments.map((a) => a.key), ...resources.map((r) => r.key)] };
  });
  if ("error" in res) return { error: res.error };

  // Only once the rows are gone for sure: a rolled-back delete must not lose files.
  for (const key of res.keys) if (key) await removeStored(key);
  const { telegramGroupChatId, telegramGroupLocale, name } = res.project;
  if (telegramGroupChatId) await sayUnlinked(telegramGroupChatId, telegramGroupLocale, name);
  refresh();
  redirect(`/${locale}/portal/admin/projects`);
}

/** The form's brandId if it names an existing brand, else null ("no brand"). */
async function brandIdOf(form: FormData): Promise<string | null> {
  const id = str(form, "brandId", 64);
  if (!UUID_RE.test(id)) return null;
  const [b] = await db.select({ id: schema.brand.id }).from(schema.brand).where(eq(schema.brand.id, id));
  return b?.id ?? null;
}

/* ----------------------------- brands ----------------------------- */

function website(value: string | null) {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function brandFields(form: FormData) {
  const email = optStr(form, "email", 200);
  return {
    name: str(form, "name", 120),
    legalName: optStr(form, "legalName", 200),
    phone: optStr(form, "phone", 60),
    email: email && EMAIL_RE.test(email) ? email.toLowerCase() : null,
    website: website(optStr(form, "website", 300)),
    address: optStr(form, "address", 500),
    notes: optStr(form, "notes", 5000),
  };
}

export async function createBrand(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const fields = brandFields(form);
  if (!fields.name) return { error: "name_required" };
  let logo: { key: string; type: string } | null = null;
  const [file] = filesFrom(form, "logo");
  try {
    if (file) logo = await saveImage(file, "brands");
  } catch (e) {
    if (e instanceof LogoError) return { error: e.code };
    throw e;
  }
  const [b] = await db
    .insert(schema.brand)
    .values({ ...fields, logoKey: logo?.key ?? null, logoType: logo?.type ?? null })
    .returning();
  refresh();
  redirect(`/${locale}/portal/admin/brands/${b.id}`);
}

export async function updateBrand(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const id = uuid(form, "brandId");
  const fields = brandFields(form);
  if (!fields.name) return { error: "name_required" };
  const [current] = await db.select().from(schema.brand).where(eq(schema.brand.id, id));
  if (!current) return { error: "not_found" };

  let logo: { logoKey: string | null; logoType: string | null } | undefined;
  const [file] = filesFrom(form, "logo");
  try {
    if (file) {
      const saved = await saveImage(file, "brands");
      logo = { logoKey: saved.key, logoType: saved.type };
    } else if (form.get("removeLogo") === "on") {
      logo = { logoKey: null, logoType: null };
    }
  } catch (e) {
    if (e instanceof LogoError) return { error: e.code };
    throw e;
  }

  await db
    .update(schema.brand)
    .set({ ...fields, ...logo, updatedAt: new Date() })
    .where(eq(schema.brand.id, id));
  if (logo && current.logoKey) await removeStored(current.logoKey);
  refresh();
  return { ok: "saved" };
}

/** Deletes the brand only; its projects stay and lose the link. */
export async function deleteBrand(form: FormData) {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const id = uuid(form, "brandId");
  // Brand resources go with the brand (cascade); take their files off the disk too.
  const files = await db
    .select({ key: schema.resource.fileKey })
    .from(schema.resource)
    .where(eq(schema.resource.brandId, id));
  const [b] = await db.delete(schema.brand).where(eq(schema.brand.id, id)).returning();
  if (b?.logoKey) await removeStored(b.logoKey);
  if (b) for (const f of files) if (f.key) await removeStored(f.key);
  refresh();
  redirect(`/${locale}/portal/admin/brands`);
}

/**
 * Sets the standing team of a brand fed by a connected platform. The change
 * also reaches the projects the platform already created: whoever is added
 * joins them, whoever is removed leaves them. Projects made by hand keep their
 * own members.
 */
export async function updateBrandStaff(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const brandId = uuid(form, "brandId");
  const [brand] = await db.select().from(schema.brand).where(eq(schema.brand.id, brandId));
  if (!brand?.externalId) return { error: "not_found" };

  const picked = form.getAll("staffIds").filter((v): v is string => typeof v === "string");
  await db.transaction(async (tx) => {
    const staff = picked.length
      ? await tx
          .select({ id: schema.user.id })
          .from(schema.user)
          .where(and(inArray(schema.user.id, picked), eq(schema.user.role, "staff"), eq(schema.user.active, true)))
      : [];
    const next = new Set(staff.map((s) => s.id));
    const current = await tx
      .select({ userId: schema.brandStaff.userId })
      .from(schema.brandStaff)
      .where(eq(schema.brandStaff.brandId, brandId));
    const added = [...next].filter((id) => !current.some((c) => c.userId === id));
    const removed = current.map((c) => c.userId).filter((id) => !next.has(id));
    const projects = await tx
      .select({ id: schema.project.id })
      .from(schema.project)
      .where(and(eq(schema.project.brandId, brandId), isNotNull(schema.project.externalId)));
    const projectIds = projects.map((p) => p.id);

    if (removed.length) {
      await tx
        .delete(schema.brandStaff)
        .where(and(eq(schema.brandStaff.brandId, brandId), inArray(schema.brandStaff.userId, removed)));
      if (projectIds.length) {
        await tx
          .delete(schema.projectMember)
          .where(and(inArray(schema.projectMember.projectId, projectIds), inArray(schema.projectMember.userId, removed)));
      }
    }
    if (added.length) {
      await tx.insert(schema.brandStaff).values(added.map((userId) => ({ brandId, userId }))).onConflictDoNothing();
      const rows = projectIds.flatMap((projectId) => added.map((userId) => ({ projectId, userId })));
      if (rows.length) await tx.insert(schema.projectMember).values(rows).onConflictDoNothing();
    }
  });
  refresh();
  return { ok: "saved" };
}

/* ----------------------------- members ---------------------------- */

export async function addProjectMember(form: FormData) {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const projectId = uuid(form, "projectId");
  const userId = str(form, "userId", 64);
  if (!userId) return;
  const added = await db
    .insert(schema.projectMember)
    .values({ projectId, userId })
    .onConflictDoNothing()
    .returning();
  if (added.length) {
    const [u] = await db.select().from(schema.user).where(eq(schema.user.id, userId));
    const [p] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
    if (u && p) await notifyAddedToProject(u, p);
  }
  refresh();
}

export async function removeProjectMember(form: FormData) {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const projectId = uuid(form, "projectId");
  const userId = str(form, "userId", 64);
  await db
    .delete(schema.projectMember)
    .where(and(eq(schema.projectMember.projectId, projectId), eq(schema.projectMember.userId, userId)));
  refresh();
}

/* ---------------------------- invitations ---------------------------- */

/**
 * Invite a new user. If the email already has an account and projects were
 * chosen, the user is added to those projects instead.
 */
export async function inviteUser(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const admin = await requireAdmin(locale);

  const email = str(form, "email", 200).toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "invalid_email" };
  const role = oneOf(str(form, "role"), USER_ROLES, "client");
  const inviteLocale = oneOf(str(form, "inviteLocale"), ["fa", "en"] as const, locale);
  const projectIds = form
    .getAll("projectIds")
    .filter((v): v is string => typeof v === "string" && UUID_RE.test(v));

  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, email));
  if (existing) {
    if (projectIds.length === 0) return { error: "exists" };
    const added = await db
      .insert(schema.projectMember)
      .values(projectIds.map((projectId) => ({ projectId, userId: existing.id })))
      .onConflictDoNothing()
      .returning();
    if (added.length) {
      const projects = await db
        .select()
        .from(schema.project)
        .where(inArray(schema.project.id, added.map((a) => a.projectId)));
      for (const p of projects) await notifyAddedToProject(existing, p);
    }
    refresh();
    return { ok: "added" };
  }

  // Replace any earlier open invite for the same address.
  await db
    .update(schema.invitation)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.invitation.email, email), isNull(schema.invitation.acceptedAt)));

  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.invitation).values({
    email,
    name: optStr(form, "name", 120),
    role,
    projectIds,
    token,
    locale: inviteLocale,
    invitedById: admin.id,
    expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000),
  });
  await notifyInvite({ email, locale: inviteLocale, token, inviterName: admin.name });
  refresh();
  return { ok: "sent" };
}

export async function resendInvite(form: FormData) {
  const locale = localeOf(form);
  const admin = await requireAdmin(locale);
  const id = uuid(form, "inviteId");
  const token = randomBytes(32).toString("base64url");
  const [inv] = await db
    .update(schema.invitation)
    .set({ token, expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000), revokedAt: null })
    .where(and(eq(schema.invitation.id, id), isNull(schema.invitation.acceptedAt)))
    .returning();
  if (inv) await notifyInvite({ email: inv.email, locale: inv.locale, token, inviterName: admin.name });
  refresh();
}

export async function revokeInvite(form: FormData) {
  const locale = localeOf(form);
  await requireAdmin(locale);
  const id = uuid(form, "inviteId");
  await db.update(schema.invitation).set({ revokedAt: new Date() }).where(eq(schema.invitation.id, id));
  refresh();
}

/* ------------------------------- users ------------------------------- */

export async function setUserRole(form: FormData) {
  const locale = localeOf(form);
  const admin = await requireAdmin(locale);
  const userId = str(form, "userId", 64);
  if (userId === admin.id) return;
  const role = oneOf(str(form, "role"), USER_ROLES, "client");
  await db.update(schema.user).set({ role, updatedAt: new Date() }).where(eq(schema.user.id, userId));
  refresh();
}

export async function setUserActive(form: FormData) {
  const locale = localeOf(form);
  const admin = await requireAdmin(locale);
  const userId = str(form, "userId", 64);
  if (userId === admin.id) return;
  const active = str(form, "active") === "true";
  await db.update(schema.user).set({ active, updatedAt: new Date() }).where(eq(schema.user.id, userId));
  // Sign a deactivated user out everywhere.
  if (!active) await db.delete(schema.session).where(eq(schema.session.userId, userId));
  refresh();
}
