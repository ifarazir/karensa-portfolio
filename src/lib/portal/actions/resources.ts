"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { canViewResource, getCurrentUser, projectAccess } from "../access";
import { db, schema } from "../db";
import { RESOURCE_KINDS, type Resource, type User } from "../db/schema";
import { oneOf, optStr, str, UUID_RE, type FormState } from "../form";
import {
  findOnePasswordItem,
  listOnePasswordItems,
  onePasswordConfigured,
  shareOnePasswordItem,
  SharePolicyError,
  type OnePasswordItem,
} from "../onepassword";
import { detectKind, normalizeUrl, titleFromUrl } from "../resources";
import { filesFrom, removeStored, saveResourceFile, UploadError } from "../storage";

type Owner = { projectId: string; brandId?: undefined } | { brandId: string; projectId?: undefined };

/** Project resources are managed by whoever manages the project; brand resources by admins. */
async function canManage(user: User, owner: Owner) {
  if (owner.projectId) return (await projectAccess(user, owner.projectId)).canManage;
  return user.role === "admin";
}

function ownerOf(r: Pick<Resource, "projectId" | "brandId">): Owner | null {
  if (r.projectId) return { projectId: r.projectId };
  if (r.brandId) return { brandId: r.brandId };
  return null;
}

function ownerFromForm(form: FormData): Owner | null {
  const projectId = str(form, "projectId", 64);
  const brandId = str(form, "brandId", 64);
  if (UUID_RE.test(projectId)) return { projectId };
  if (UUID_RE.test(brandId)) return { brandId };
  return null;
}

function refresh() {
  revalidatePath("/[locale]/portal", "layout");
}

/**
 * Creates or (with resourceId) updates a resource. It needs a link or a file.
 * Picking several files with no link makes one resource per file. An empty
 * kind is detected from the link; an empty title is taken from the link or
 * the file name.
 */
export async function saveResource(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "not_found" };

  const resourceId = str(form, "resourceId", 64);
  let current: Resource | undefined;
  if (resourceId) {
    if (!UUID_RE.test(resourceId)) return { error: "not_found" };
    [current] = await db.select().from(schema.resource).where(eq(schema.resource.id, resourceId));
    if (!current) return { error: "not_found" };
  }
  const owner = current ? ownerOf(current) : ownerFromForm(form);
  if (!owner || !(await canManage(user, owner))) return { error: "not_found" };

  const typedTitle = str(form, "title", 160);
  const fields = {
    label: optStr(form, "label", 60),
    note: optStr(form, "note", 1000),
    internal: form.get("internal") === "on",
  };

  // A 1Password item: only its ids are stored; it can't also carry a link or a file.
  // The vault holds every client's secrets, so only admins link items or change who sees them.
  if (form.get("source") === "1password" || current?.opItemId) {
    if (user.role !== "admin") return { error: "not_found" };
    if (current) {
      await db
        .update(schema.resource)
        .set({ ...fields, title: typedTitle || current.title, updatedAt: new Date() })
        .where(eq(schema.resource.id, current.id));
      refresh();
      return { ok: "saved" };
    }
    const itemId = str(form, "opItemId", 64);
    if (!itemId) return { error: "op_pick" };
    if (!onePasswordConfigured()) return { error: "op_unavailable" };
    let item: OnePasswordItem | null;
    try {
      item = await findOnePasswordItem(itemId);
    } catch (err) {
      console.error("[portal] 1password lookup failed:", err);
      return { error: "op_unavailable" };
    }
    if (!item) return { error: "op_missing" };
    await db.insert(schema.resource).values({
      ...owner,
      ...fields,
      kind: "access",
      title: typedTitle || item.title,
      opVaultId: item.vaultId,
      opItemId: item.id,
      opCategory: item.category,
      createdById: user.id,
    });
    refresh();
    return { ok: "added" };
  }

  const rawUrl = str(form, "url", 2000);
  const url = normalizeUrl(rawUrl);
  if (rawUrl && !url) return { error: "bad_url" };
  const files = filesFrom(form, "file");
  const removeFile = form.get("removeFile") === "on";
  const keepsFile = Boolean(current?.fileKey) && !removeFile;
  if (!url && files.length === 0 && !keepsFile) return { error: "link_or_file" };

  const kindInput = str(form, "kind", 20);
  // "access" is for 1Password items only.
  const kindFor = (hasFile: boolean) =>
    kindInput && kindInput !== "access" ? oneOf(kindInput, RESOURCE_KINDS, "other") : detectKind(url, hasFile);

  let saved: Awaited<ReturnType<typeof saveResourceFile>>[];
  try {
    // One file goes with a link or an edit; several files alone become several resources.
    saved = [];
    for (const f of current || url ? files.slice(0, 1) : files) saved.push(await saveResourceFile(f));
  } catch (e) {
    if (e instanceof UploadError) return { error: e.code };
    throw e;
  }

  if (current) {
    const file = saved[0];
    const hasFile = Boolean(file) || keepsFile;
    const fileName = file?.fileName ?? (keepsFile ? current.fileName : null);
    await db
      .update(schema.resource)
      .set({
        ...fields,
        url,
        kind: kindFor(hasFile),
        title: typedTitle || (url ? titleFromUrl(url) : fileName ?? current.title),
        ...(file ?? (removeFile ? { fileKey: null, fileName: null, fileType: null, fileSize: null } : {})),
        updatedAt: new Date(),
      })
      .where(eq(schema.resource.id, current.id));
    if ((file || removeFile) && current.fileKey) await removeStored(current.fileKey);
    refresh();
    return { ok: "saved" };
  }

  const base = { ...owner, ...fields, createdById: user.id };
  const rows =
    saved.length > 1
      ? saved.map((file) => ({ ...base, ...file, url: null, kind: kindFor(true), title: file.fileName }))
      : [
          {
            ...base,
            ...saved[0],
            url,
            kind: kindFor(saved.length > 0),
            title: typedTitle || (url ? titleFromUrl(url) : saved[0].fileName),
          },
        ];
  await db.insert(schema.resource).values(rows);
  refresh();
  return { ok: "added" };
}

export async function deleteResource(form: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = str(form, "resourceId", 64);
  if (!UUID_RE.test(id)) return;
  const [r] = await db.select().from(schema.resource).where(eq(schema.resource.id, id));
  const owner = r && ownerOf(r);
  if (!owner || !(await canManage(user, owner))) return;
  await db.delete(schema.resource).where(eq(schema.resource.id, id));
  if (r.fileKey) await removeStored(r.fileKey);
  refresh();
}

/** The items an admin can pick from, for the "From 1Password" dialog. */
export async function onePasswordItems(): Promise<{ items: OnePasswordItem[] } | { error: "unavailable" }> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin" || !onePasswordConfigured()) return { error: "unavailable" };
  try {
    return { items: await listOnePasswordItems() };
  } catch (err) {
    console.error("[portal] 1password list failed:", err);
    return { error: "unavailable" };
  }
}

const LINK_REUSE_MS = 60 * 1000;
/** Links made in the last minute, per person and resource, so repeat clicks don't make new shares. */
const recentLinks = new Map<string, { url: string; at: number }>();

/**
 * A 1Password share link to a resource's item that only the signed-in
 * person's email can open. Made on request, reused for a minute, never stored.
 */
export async function onePasswordLink(
  resourceId: string,
): Promise<{ url: string } | { error: "generic" | "unavailable" | "policy" | "missing" }> {
  const user = await getCurrentUser();
  if (!user || !UUID_RE.test(resourceId)) return { error: "generic" };
  const [r] = await db.select().from(schema.resource).where(eq(schema.resource.id, resourceId));
  if (!r?.opItemId || !r.opVaultId || !(await canViewResource(user, r))) return { error: "generic" };
  if (!onePasswordConfigured()) return { error: "unavailable" };

  const key = `${user.id}:${r.id}`;
  const now = Date.now();
  for (const [k, v] of recentLinks) if (now - v.at > LINK_REUSE_MS) recentLinks.delete(k);
  const recent = recentLinks.get(key);
  if (recent) return { url: recent.url };

  let url: string;
  try {
    url = await shareOnePasswordItem(r.opVaultId, r.opItemId, user.email);
  } catch (err) {
    if (err instanceof SharePolicyError) return { error: "policy" };
    // An item deleted or archived in 1Password needs the team, not a retry.
    const gone = await findOnePasswordItem(r.opItemId).then((i) => !i, () => false);
    if (gone) {
      console.warn(`[portal] 1password item of resource ${r.id} is gone from the vault`);
      return { error: "missing" };
    }
    console.error("[portal] 1password share failed:", err);
    return { error: "unavailable" };
  }
  recentLinks.set(key, { url, at: now });
  await db
    .update(schema.resource)
    .set({ opSharedAt: new Date(), opSharedById: user.id })
    .where(eq(schema.resource.id, r.id));
  console.info(`[portal] 1password link for resource ${r.id} made for user ${user.id}`);
  refresh();
  return { url };
}
