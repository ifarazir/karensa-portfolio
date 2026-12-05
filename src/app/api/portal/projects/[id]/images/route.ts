import { getCurrentUser, projectAccess } from "@/lib/portal/access";
import { saveFiles } from "@/lib/portal/storage";

/** Raster types only: SVG can carry script. Each is checked against the file's first bytes. */
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => b.subarray(0, 4).toString("latin1") === "GIF8",
  "image/webp": (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  "image/avif": (b) => b.subarray(4, 12).toString("latin1").startsWith("ftypavi"),
};

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Uploads an image placed inside a rich-text description. It is stored as a
 * project attachment with no request or task, so it stays out of the files
 * list and is served by /api/portal/files/[id] under the project's access rules.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  if (!(await projectAccess(user, id)).canView) return Response.json({ error: "not_found" }, { status: 404 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "missing_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "too_large" }, { status: 413 });

  const head = Buffer.from(await file.slice(0, 16).arrayBuffer());
  const check = SIGNATURES[file.type];
  if (!check || !check(head)) return Response.json({ error: "image_type" }, { status: 415 });

  const [saved] = await saveFiles([file], { projectId: id, uploadedById: user.id });
  return Response.json({ id: saved.id, url: `/api/portal/files/${saved.id}` });
}
