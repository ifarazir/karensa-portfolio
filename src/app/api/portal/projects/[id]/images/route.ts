import { getCurrentUser, projectAccess } from "@/lib/portal/access";
import { saveInlineImage } from "@/lib/portal/storage";

/** Uploads an image placed inside a rich-text description (see saveInlineImage). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  if (!(await projectAccess(user, id)).canView) return Response.json({ error: "not_found" }, { status: 404 });

  const form = await req.formData().catch(() => null);
  const res = await saveInlineImage(form?.get("file"), id, user.id);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  return Response.json(res);
}
