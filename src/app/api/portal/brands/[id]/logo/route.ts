import { and, eq } from "drizzle-orm";
import { getCurrentUser, isTeam } from "@/lib/portal/access";
import { db, schema } from "@/lib/portal/db";
import { readStored } from "@/lib/portal/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const [b] = await db
    .select({ logoKey: schema.brand.logoKey, logoType: schema.brand.logoType })
    .from(schema.brand)
    .where(eq(schema.brand.id, id));
  if (!b?.logoKey || !b.logoType) return new Response("Not found", { status: 404 });

  // A client sees the logo only through a project of that brand they belong to.
  if (!isTeam(user)) {
    const [member] = await db
      .select({ id: schema.project.id })
      .from(schema.project)
      .innerJoin(schema.projectMember, eq(schema.projectMember.projectId, schema.project.id))
      .where(and(eq(schema.project.brandId, id), eq(schema.projectMember.userId, user.id)))
      .limit(1);
    if (!member) return new Response("Not found", { status: 404 });
  }

  let data: Buffer;
  try {
    data = await readStored(b.logoKey);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": b.logoType,
      "Content-Length": String(data.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
