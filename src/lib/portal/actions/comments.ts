"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { isTeam, requireProjectView, requireUser } from "../access";
import { db, schema } from "../db";
import { addEvent } from "../events";
import { localeOf, str, uuid, type FormState } from "../form";
import { notifyComment } from "../notify";
import { checkFiles, filesFrom, saveFiles, UploadError } from "../storage";

export async function addComment(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const kind = str(form, "kind") === "task" ? "task" : "request";
  const targetId = uuid(form, "targetId");

  const target =
    kind === "task"
      ? (await db.select().from(schema.task).where(eq(schema.task.id, targetId)))[0]
      : (await db.select().from(schema.request).where(eq(schema.request.id, targetId)))[0];
  if (!target) return { error: "generic" };
  await requireProjectView(user, target.projectId);

  const body = str(form, "body", 20000);
  const files = filesFrom(form, "files");
  if (!body && files.length === 0) return { error: "missing_fields" };
  const internal = isTeam(user) && form.get("internal") === "on";

  let fileCount = 0;
  try {
    checkFiles(files);
    const ev = await addEvent({
      projectId: target.projectId,
      requestId: kind === "request" ? target.id : null,
      taskId: kind === "task" ? target.id : null,
      actorId: user.id,
      kind: "comment",
      body: body || null,
      internal,
    });
    fileCount = (await saveFiles(files, {
      projectId: target.projectId,
      eventId: ev.id,
      requestId: kind === "request" ? target.id : null,
      taskId: kind === "task" ? target.id : null,
      uploadedById: user.id,
    })).length;
  } catch (err) {
    if (err instanceof UploadError) return { error: err.code };
    console.error("[portal] addComment failed:", err);
    return { error: "generic" };
  }

  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, target.projectId));
  await notifyComment(
    { kind, id: target.id, title: target.title, assigneeId: target.assigneeId, number: target.number },
    project,
    user,
    body,
    internal,
    fileCount,
  );
  revalidatePath("/[locale]/portal", "layout");
  return { ok: "sent" };
}
