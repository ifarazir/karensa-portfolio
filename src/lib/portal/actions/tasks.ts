"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { assignableUsers, isTeam, requireProjectManage, requireProjectView, requireUser } from "../access";
import { db, schema } from "../db";
import { PRIORITIES, TASK_STATUSES } from "../db/schema";
import { addEvent } from "../events";
import { dateOrNull, localeOf, oneOf, str, uuid, type FormState } from "../form";
import { notifyAssigned, notifyTaskReview, notifyTaskStatus } from "../notify";
import { richTextFrom, richTextToPlain } from "../richtext";
import { checkFiles, filesFrom, saveFiles, UploadError } from "../storage";
import { canMoveTask } from "../task-flow";

function refresh() {
  revalidatePath("/[locale]/portal", "layout");
}

async function managed(form: FormData) {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const [task] = await db.select().from(schema.task).where(eq(schema.task.id, uuid(form, "taskId")));
  if (!task) throw new Error("task not found");
  await requireProjectManage(user, task.projectId);
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, task.projectId));
  return { locale, user, task, project };
}

export async function createTask(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const projectId = uuid(form, "projectId");
  await requireProjectManage(user, projectId);

  const title = str(form, "title", 200);
  if (!title) return { error: "missing_fields" };

  const assigneeId = str(form, "assigneeId", 64) || null;
  const allowed = assigneeId ? await assignableUsers(projectId) : [];
  const safeAssignee = assigneeId && allowed.some((u) => u.id === assigneeId) ? assigneeId : null;

  let id: string;
  try {
    const files = filesFrom(form, "files");
    checkFiles(files);
    const [task] = await db
      .insert(schema.task)
      .values({
        projectId,
        title,
        description: richTextFrom(form, "description") || null,
        priority: oneOf(str(form, "priority"), PRIORITIES, "normal"),
        assigneeId: safeAssignee,
        dueDate: dateOrNull(str(form, "dueDate", 10)),
        createdById: user.id,
      })
      .returning();
    id = task.id;
    await saveFiles(files, { projectId, taskId: task.id, uploadedById: user.id });
    await addEvent({ projectId, taskId: task.id, actorId: user.id, kind: "created" });
    if (safeAssignee) {
      const [project] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
      await notifyAssigned({ kind: "task", id: task.id, title, number: task.number }, project, user, safeAssignee);
    }
  } catch (err) {
    if (err instanceof UploadError) return { error: err.code };
    console.error("[portal] createTask failed:", err);
    return { error: "generic" };
  }

  refresh();
  redirect(`/${locale}/portal/tasks/${id}`);
}

export async function updateTaskStatus(form: FormData) {
  const { user, task, project } = await managed(form);
  const status = oneOf(str(form, "status"), TASK_STATUSES, task.status);
  const note = richTextFrom(form, "note") || null;
  if (status === task.status && !note) return;
  // Only the next steps of the flow; the board turns this into a failed move.
  if (status !== task.status && !canMoveTask(task.status, status)) {
    throw new Error(`task can't go from ${task.status} to ${status}`);
  }

  await db
    .update(schema.task)
    .set({
      status,
      updatedAt: new Date(),
      completedAt: status === "done" ? (task.completedAt ?? new Date()) : null,
    })
    .where(eq(schema.task.id, task.id));
  await addEvent({
    projectId: task.projectId,
    taskId: task.id,
    actorId: user.id,
    kind: "status",
    body: note,
    meta: { from: task.status, to: status },
  });
  await notifyTaskStatus(task, project, user, status, note && richTextToPlain(note));
  refresh();
}

export async function assignTask(form: FormData) {
  const { user, task, project } = await managed(form);
  const assigneeId = str(form, "assigneeId", 64) || null;
  if (assigneeId) {
    const allowed = await assignableUsers(task.projectId);
    if (!allowed.some((u) => u.id === assigneeId)) return;
  }
  if (assigneeId === task.assigneeId) return;
  await db.update(schema.task).set({ assigneeId, updatedAt: new Date() }).where(eq(schema.task.id, task.id));
  await addEvent({ projectId: task.projectId, taskId: task.id, actorId: user.id, kind: "assigned", meta: { assigneeId } });
  if (assigneeId) await notifyAssigned({ kind: "task", id: task.id, title: task.title, number: task.number }, project, user, assigneeId);
  refresh();
}

export async function updateTaskDetails(form: FormData) {
  const { task } = await managed(form);
  const title = str(form, "title", 200);
  if (!title) return;
  await db
    .update(schema.task)
    .set({
      title,
      description: richTextFrom(form, "description") || null,
      priority: oneOf(str(form, "priority"), PRIORITIES, task.priority),
      dueDate: dateOrNull(str(form, "dueDate", 10)),
      updatedAt: new Date(),
    })
    .where(eq(schema.task.id, task.id));
  refresh();
}

/* ----------------------- client review of a tested task ----------------------- */

/** The task when the signed-in client may review it: their project, and ready for test. */
async function reviewable(form: FormData) {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const [task] = await db.select().from(schema.task).where(eq(schema.task.id, uuid(form, "taskId")));
  if (!task) return null;
  await requireProjectView(user, task.projectId);
  if (isTeam(user) || task.status !== "ready_for_test") return null;
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, task.projectId));
  return { user, task, project };
}

/** "Done": the client accepts the work and the task is completed. */
export async function approveTask(form: FormData) {
  const ctx = await reviewable(form);
  if (!ctx) return;
  const { user, task, project } = ctx;
  await db
    .update(schema.task)
    .set({ status: "done", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.task.id, task.id));
  await addEvent({
    projectId: task.projectId,
    taskId: task.id,
    actorId: user.id,
    kind: "approved",
    meta: { from: task.status, to: "done" },
  });
  await notifyTaskReview(task, project, user, true, null);
  refresh();
}

/** "Needs changes": the client says what to fix (rich text and files) and the task goes back to in progress. */
export async function requestTaskChanges(_prev: FormState, form: FormData): Promise<FormState> {
  const ctx = await reviewable(form);
  if (!ctx) return { error: "generic" };
  const { user, task, project } = ctx;
  const changes = richTextFrom(form, "changes");
  if (!changes) return { error: "changes_required" };

  let fileCount = 0;
  try {
    const files = filesFrom(form, "files");
    checkFiles(files);
    await db
      .update(schema.task)
      .set({ status: "in_progress", completedAt: null, updatedAt: new Date() })
      .where(eq(schema.task.id, task.id));
    const ev = await addEvent({
      projectId: task.projectId,
      taskId: task.id,
      actorId: user.id,
      kind: "changes_requested",
      body: changes,
      meta: { from: task.status, to: "in_progress" },
    });
    fileCount = (await saveFiles(files, { projectId: task.projectId, taskId: task.id, eventId: ev.id, uploadedById: user.id }))
      .length;
  } catch (err) {
    if (err instanceof UploadError) return { error: err.code };
    console.error("[portal] requestTaskChanges failed:", err);
    return { error: "generic" };
  }
  await notifyTaskReview(task, project, user, false, changes, fileCount);
  refresh();
  return { ok: "sent" };
}
