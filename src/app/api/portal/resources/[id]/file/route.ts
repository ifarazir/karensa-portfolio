import { eq } from "drizzle-orm";
import { canViewResource, getCurrentUser } from "@/lib/portal/access";
import { db, schema } from "@/lib/portal/db";
import { readStored } from "@/lib/portal/storage";

const INLINE = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|video\/(mp4|webm))$/;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const [r] = await db.select().from(schema.resource).where(eq(schema.resource.id, id));
  if (!r?.fileKey || !r.fileName || !r.fileType) return new Response("Not found", { status: 404 });
  if (!(await canViewResource(user, r))) return new Response("Not found", { status: 404 });

  let data: Buffer;
  try {
    data = await readStored(r.fileKey);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const disposition = INLINE.test(r.fileType) ? "inline" : "attachment";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": r.fileType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(r.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
