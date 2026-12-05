import { eq } from "drizzle-orm";
import { getCurrentUser, projectAccess } from "@/lib/portal/access";
import { db, schema } from "@/lib/portal/db";
import { imageResponse } from "@/lib/portal/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  if (!(await projectAccess(user, id)).canView) return new Response("Not found", { status: 404 });

  const [p] = await db
    .select({ iconKey: schema.project.iconKey, iconType: schema.project.iconType })
    .from(schema.project)
    .where(eq(schema.project.id, id));
  if (!p?.iconKey || !p.iconType) return new Response("Not found", { status: 404 });
  return imageResponse(p.iconKey, p.iconType);
}
