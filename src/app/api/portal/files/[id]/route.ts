import { eq } from "drizzle-orm";
import { getCurrentUser, isTeam, projectAccess } from "@/lib/portal/access";
import { db, schema } from "@/lib/portal/db";
import { readStored, removeStored } from "@/lib/portal/storage";

const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|video\/(mp4|webm))$/;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [file] = await db.select().from(schema.attachment).where(eq(schema.attachment.id, id));
  if (!file) return new Response("Not found", { status: 404 });

  const access = await projectAccess(user, file.projectId);
  if (!access.canView) return new Response("Not found", { status: 404 });

  // Files on internal notes are for the team only.
  if (file.eventId && !isTeam(user)) {
    const [ev] = await db
      .select({ internal: schema.event.internal })
      .from(schema.event)
      .where(eq(schema.event.id, file.eventId));
    if (ev?.internal) return new Response("Not found", { status: 404 });
  }

  let data: Buffer;
  try {
    data = await readStored(file.storageKey);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const disposition = INLINE.test(file.mimeType) ? "inline" : "attachment";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}

/** How long after upload the uploader may still delete an inline image. */
const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Lets the editor drop a marked-up image it uploaded and then replaced or
 * undid. Only the uploader's own inline images (not linked to a request,
 * task, note or round) from the last day qualify; anything else is 404.
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const [file] = await db.select().from(schema.attachment).where(eq(schema.attachment.id, id));
  const deletable =
    file &&
    file.uploadedById === user.id &&
    !file.requestId &&
    !file.taskId &&
    !file.eventId &&
    !file.roundId &&
    file.mimeType.startsWith("image/") &&
    Date.now() - file.createdAt.getTime() < DELETE_WINDOW_MS;
  if (!deletable) return new Response("Not found", { status: 404 });

  await db.delete(schema.attachment).where(eq(schema.attachment.id, id));
  await removeStored(file.storageKey);
  return new Response(null, { status: 204 });
}
