import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { isTeam } from "./access";
import { db, schema } from "./db";
import {
  PRIORITIES,
  REQUEST_TYPES,
  type Answers,
  type Project,
  type Request,
  type RequestRound,
  type Task,
  type User,
} from "./db/schema";
import { addEvent } from "./events";
import { oneOf, str } from "./form";
import { notifyComment, notifyNewRequest, notifyRoundAnswered, notifyTaskReview } from "./notify";
import { directFiles } from "./queries";
import { richTextFrom } from "./richtext";
import { checkFiles, filesFrom, saveFiles, UploadError } from "./storage";

/**
 * What a client can do on a request or a task. The portal's server actions and
 * the platform API (integrations/magnet.ts) both go through these, so the two
 * behave the same. Callers check access first: nothing here looks at who may
 * see the project.
 */

export type OpError = { error: string };

/** Runs the notifications: straight away by default, or after the response. */
export type Notifier = (send: () => Promise<void>) => Promise<void>;
const now: Notifier = (send) => send();

function failure(err: unknown, what: string): OpError {
  if (err instanceof UploadError) return { error: err.code };
  console.error(`[portal] ${what} failed:`, err);
  return { error: "generic" };
}

/** Whether a form sent again says what the request it already became says. */
async function isSameForm(sent: Request, form: FormData, title: string, description: string, files: File[]) {
  if (
    sent.title !== title ||
    sent.description !== description ||
    sent.type !== oneOf(str(form, "type"), REQUEST_TYPES, "feature") ||
    sent.priority !== oneOf(str(form, "priority"), PRIORITIES, "normal")
  ) {
    return false;
  }
  const stored = await directFiles({ requestId: sent.id });
  const key = (name: string, size: number) => `${size}:${name.slice(0, 200) || "file"}`;
  const before = stored.map((f) => key(f.fileName, f.size)).sort();
  const now = files.map((f) => key(f.name, f.size)).sort();
  return before.length === now.length && before.every((k, i) => k === now[i]);
}

export async function submitRequest(
  user: User,
  project: Project,
  form: FormData,
  opts: { externalId?: string; notify?: Notifier } = {},
): Promise<OpError | { id: string }> {
  const { externalId = null, notify = now } = opts;
  const title = str(form, "title", 200);
  const description = richTextFrom(form, "description");
  const files = filesFrom(form, "files");
  if (!title) return { error: "missing_fields" };
  // Attached files can carry the whole request (a brief, a screenshot), so the text is optional then.
  if (!description && files.length === 0) return { error: "missing_description" };

  let filed: string | null = null;
  try {
    checkFiles(files);
    const [req] = await db
      .insert(schema.request)
      .values({
        projectId: project.id,
        type: oneOf(str(form, "type"), REQUEST_TYPES, "feature"),
        title,
        description,
        priority: oneOf(str(form, "priority"), PRIORITIES, "normal"),
        createdById: user.id,
        externalId,
      })
      .onConflictDoNothing({ target: schema.request.externalId })
      .returning();
    if (!req) {
      // This form already got here once, but its answer was lost.
      const [sent] = await db
        .select()
        .from(schema.request)
        .where(and(eq(schema.request.externalId, externalId!), eq(schema.request.projectId, project.id)));
      if (!sent) return { error: "generic" };
      // Edited since then: say so, rather than answer "sent" and drop what was added.
      return (await isSameForm(sent, form, title, description, files)) ? { id: sent.id } : { error: "already_sent" };
    }
    filed = req.id;
    const saved = await saveFiles(files, { projectId: project.id, requestId: req.id, uploadedById: user.id });
    await addEvent({ projectId: project.id, requestId: req.id, actorId: user.id, kind: "created" });
    filed = null;
    await notify(() => notifyNewRequest(req, project, user, saved.length));
    return { id: req.id };
  } catch (err) {
    // A half-filed request would swallow the retry (same external id) along with its files.
    if (filed && externalId) await db.delete(schema.request).where(eq(schema.request.id, filed)).catch(() => {});
    return failure(err, "createRequest");
  }
}

export async function postComment(
  user: User,
  target: { kind: "request"; item: Request } | { kind: "task"; item: Task },
  project: Project,
  form: FormData,
  notify: Notifier = now,
): Promise<OpError | { id: string }> {
  const { kind, item } = target;
  const body = str(form, "body", 20000);
  const files = filesFrom(form, "files");
  if (!body && files.length === 0) return { error: "missing_fields" };
  const internal = isTeam(user) && form.get("internal") === "on";
  const owner = {
    projectId: item.projectId,
    requestId: kind === "request" ? item.id : null,
    taskId: kind === "task" ? item.id : null,
  };

  let id: string;
  let fileCount = 0;
  try {
    checkFiles(files);
    const ev = await addEvent({ ...owner, actorId: user.id, kind: "comment", body: body || null, internal });
    id = ev.id;
    fileCount = (await saveFiles(files, { ...owner, eventId: ev.id, uploadedById: user.id })).length;
  } catch (err) {
    return failure(err, "addComment");
  }
  await notify(() =>
    notifyComment(
      { kind, id: item.id, title: item.title, assigneeId: item.assigneeId, number: item.number },
      project,
      user,
      body,
      internal,
      fileCount,
    ),
  );
  return { id };
}

/** False when the request is already closed. */
export async function withdraw(user: User, req: Request): Promise<boolean> {
  const [done] = await db
    .update(schema.request)
    .set({ status: "withdrawn", updatedAt: new Date() })
    .where(and(eq(schema.request.id, req.id), inArray(schema.request.status, ["submitted", "in_review", "needs_info"])))
    .returning({ id: schema.request.id });
  if (!done) return false;
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "status",
    meta: { from: req.status, to: "withdrawn" },
  });
  return true;
}

export async function submitAnswers(
  user: User,
  round: RequestRound,
  req: Request,
  project: Project,
  form: FormData,
  notify: Notifier = now,
): Promise<OpError | { id: string }> {
  if (round.answeredAt || req.status === "merged") return { error: "generic" };

  const answers: Answers = {};
  const fileQuestions: { id: string; files: File[] }[] = [];

  for (const q of round.questions) {
    const field = `q_${q.id}`;
    if (q.kind === "file") {
      const files = filesFrom(form, field);
      if (q.required && files.length === 0) return { error: "missing_answers" };
      fileQuestions.push({ id: q.id, files });
      continue;
    }
    if (q.kind === "multi") {
      const picked = form
        .getAll(field)
        .filter((v): v is string => typeof v === "string" && (q.options ?? []).includes(v));
      if (q.required && picked.length === 0) return { error: "missing_answers" };
      if (picked.length) answers[q.id] = picked;
      continue;
    }
    let value = str(form, field, 20000);
    if (q.kind === "single" && value && !(q.options ?? []).includes(value)) value = "";
    if (q.kind === "yesno" && value && value !== "yes" && value !== "no") value = "";
    if (q.required && !value) return { error: "missing_answers" };
    if (value) answers[q.id] = value;
  }

  try {
    // Before anything is stored, so one refused file doesn't leave the others behind.
    checkFiles(fileQuestions.flatMap((fq) => fq.files));
    for (const fq of fileQuestions) {
      const saved = await saveFiles(fq.files, {
        projectId: req.projectId,
        requestId: req.id,
        roundId: round.id,
        uploadedById: user.id,
      });
      if (saved.length) answers[fq.id] = saved.map((s) => s.id);
    }
  } catch (err) {
    return failure(err, "answerRound");
  }

  // Two people can answer at once; the first one's answers stand.
  const [claimed] = await db
    .update(schema.requestRound)
    .set({ answers, answeredById: user.id, answeredAt: new Date() })
    .where(and(eq(schema.requestRound.id, round.id), isNull(schema.requestRound.answeredAt)))
    .returning({ id: schema.requestRound.id });
  if (!claimed) return { error: "generic" };
  await db
    .update(schema.request)
    .set({ status: "in_review", updatedAt: new Date() })
    .where(and(eq(schema.request.id, req.id), eq(schema.request.status, "needs_info")));
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "round_answered",
    meta: { roundId: round.id },
  });
  await notify(() =>
    notifyRoundAnswered(req, project, user, { position: round.position, questions: round.questions, answers }),
  );
  return { id: round.id };
}

/** "Done": the client accepts a task that was ready for test. False when it no longer is. */
export async function acceptTask(user: User, task: Task, project: Project, notify: Notifier = now): Promise<boolean> {
  const [done] = await db
    .update(schema.task)
    .set({ status: "done", completedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(schema.task.id, task.id), eq(schema.task.status, "ready_for_test")))
    .returning({ id: schema.task.id });
  if (!done) return false;
  await addEvent({
    projectId: task.projectId,
    taskId: task.id,
    actorId: user.id,
    kind: "approved",
    meta: { from: "ready_for_test", to: "done" },
  });
  await notify(() => notifyTaskReview(task, project, user, true, null));
  return true;
}

/** "Needs changes": the client says what to fix (rich text and files) and the task goes back to in progress. */
export async function sendTaskBack(
  user: User,
  task: Task,
  project: Project,
  form: FormData,
  notify: Notifier = now,
): Promise<OpError | { id: string }> {
  const changes = richTextFrom(form, "changes");
  if (!changes) return { error: "changes_required" };

  let id: string;
  let fileCount = 0;
  try {
    const files = filesFrom(form, "files");
    checkFiles(files);
    const [moved] = await db
      .update(schema.task)
      .set({ status: "in_progress", completedAt: null, updatedAt: new Date() })
      .where(and(eq(schema.task.id, task.id), eq(schema.task.status, "ready_for_test")))
      .returning({ id: schema.task.id });
    if (!moved) return { error: "generic" };
    const ev = await addEvent({
      projectId: task.projectId,
      taskId: task.id,
      actorId: user.id,
      kind: "changes_requested",
      body: changes,
      meta: { from: "ready_for_test", to: "in_progress" },
    });
    id = ev.id;
    fileCount = (await saveFiles(files, { projectId: task.projectId, taskId: task.id, eventId: ev.id, uploadedById: user.id }))
      .length;
  } catch (err) {
    return failure(err, "requestTaskChanges");
  }
  await notify(() => notifyTaskReview(task, project, user, false, changes, fileCount));
  return { id };
}
