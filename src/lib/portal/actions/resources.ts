"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getCurrentUser, projectAccess } from "../access";
import { db, schema } from "../db";
import { RESOURCE_KINDS, type Resource, type User } from "../db/schema";
import { oneOf, optStr, str, UUID_RE, type FormState } from "../form";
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

  const rawUrl = str(form, "url", 2000);
  const url = normalizeUrl(rawUrl);
  if (rawUrl && !url) return { error: "bad_url" };
  const files = filesFrom(form, "file");
  const removeFile = form.get("removeFile") === "on";
  const keepsFile = Boolean(current?.fileKey) && !removeFile;
  if (!url && files.length === 0 && !keepsFile) return { error: "link_or_file" };

  const kindInput = str(form, "kind", 20);
  const fields = {
    label: optStr(form, "label", 60),
    note: optStr(form, "note", 1000),
    internal: form.get("internal") === "on",
  };
  const kindFor = (hasFile: boolean) =>
    kindInput ? oneOf(kindInput, RESOURCE_KINDS, "other") : detectKind(url, hasFile);
  const typedTitle = str(form, "title", 160);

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
