"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import {
  assignableUsers,
  requireProjectManage,
  requireProjectView,
  requireUser,
  type Locale,
} from "../access";
import { db, schema } from "../db";
import {
  PRIORITIES,
  QUESTION_KINDS,
  REQUEST_TYPES,
  type Answers,
  type Question,
  type User,
} from "../db/schema";
import { addEvent } from "../events";
import { dateOrNull, localeOf, oneOf, optStr, str, uuid, type FormState } from "../form";
import {
  notifyAssigned,
  notifyNewRequest,
  notifyRequestDecision,
  notifyRoundAnswered,
  notifyRoundSent,
} from "../notify";
import { richTextFrom } from "../richtext";
import { checkFiles, filesFrom, saveFiles, UploadError } from "../storage";

function refresh() {
  revalidatePath("/[locale]/portal", "layout");
}

async function loadRequest(id: string) {
  const [req] = await db.select().from(schema.request).where(eq(schema.request.id, id));
  if (!req) throw new Error("request not found");
  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, req.projectId));
  return { req, project };
}

async function managed(form: FormData) {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const { req, project } = await loadRequest(uuid(form, "requestId"));
  await requireProjectManage(user, req.projectId);
  return { locale, user, req, project };
}

function uploadError(err: unknown): FormState {
  if (err instanceof UploadError) return { error: err.code };
  console.error("[portal] request action failed:", err);
  return { error: "generic" };
}

/* ------------------------------ create ------------------------------ */

export async function createRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const projectId = uuid(form, "projectId");
  await requireProjectView(user, projectId);

  const title = str(form, "title", 200);
  const description = richTextFrom(form, "description");
  if (!title || !description) return { error: "missing_fields" };

  let id: string;
  try {
    const files = filesFrom(form, "files");
    checkFiles(files);
    const [req] = await db
      .insert(schema.request)
      .values({
        projectId,
        type: oneOf(str(form, "type"), REQUEST_TYPES, "feature"),
        title,
        description,
        priority: oneOf(str(form, "priority"), PRIORITIES, "normal"),
        createdById: user.id,
      })
      .returning();
    id = req.id;
    const saved = await saveFiles(files, { projectId, requestId: req.id, uploadedById: user.id });
    await addEvent({ projectId, requestId: req.id, actorId: user.id, kind: "created" });
    const [project] = await db.select().from(schema.project).where(eq(schema.project.id, projectId));
    await notifyNewRequest(req, project, user, saved.length);
  } catch (err) {
    return uploadError(err);
  }

  refresh();
  redirect(`/${locale}/portal/requests/${id}`);
}

/* --------------------------- team actions --------------------------- */

export async function startReview(form: FormData) {
  const { user, req } = await managed(form);
  if (req.status !== "submitted" && req.status !== "rejected" && req.status !== "withdrawn") return;
  await setStatus(req.id, req.projectId, user, req.status, "in_review");
  refresh();
}

async function setStatus(
  requestId: string,
  projectId: string,
  user: User,
  from: string,
  to: (typeof schema.request.$inferSelect)["status"],
  body?: string | null,
) {
  await db.update(schema.request).set({ status: to, updatedAt: new Date() }).where(eq(schema.request.id, requestId));
  await addEvent({ projectId, requestId, actorId: user.id, kind: "status", body, meta: { from, to } });
}

export async function assignRequest(form: FormData) {
  const { user, req, project } = await managed(form);
  const assigneeId = str(form, "assigneeId", 64) || null;
  if (assigneeId) {
    const allowed = await assignableUsers(req.projectId);
    if (!allowed.some((u) => u.id === assigneeId)) return;
  }
  if (assigneeId === req.assigneeId) return;
  await db
    .update(schema.request)
    .set({ assigneeId, updatedAt: new Date() })
    .where(eq(schema.request.id, req.id));
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "assigned",
    meta: { assigneeId },
  });
  if (assigneeId) await notifyAssigned({ kind: "request", id: req.id, title: req.title, number: req.number }, project, user, assigneeId);
  refresh();
}

const questionSchema = z.object({
  id: z.string().min(1).max(40),
  kind: z.enum(QUESTION_KINDS),
  label: z.string().trim().min(1).max(500),
  help: z.string().trim().max(500).optional(),
  options: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
  required: z.boolean(),
});

const questionsSchema = z
  .array(questionSchema)
  .min(1)
  .max(40)
  .refine((qs) =>
    qs.every((q) => (q.kind === "single" || q.kind === "multi" ? (q.options?.length ?? 0) >= 2 : true)),
  );

export async function sendRound(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, req, project } = await managed(form);
  if (req.status !== "submitted" && req.status !== "in_review" && req.status !== "needs_info") {
    return { error: "generic" };
  }

  let questions: Question[];
  try {
    const parsed = questionsSchema.safeParse(JSON.parse(str(form, "questions", 100000) || "[]"));
    if (!parsed.success) return { error: "invalid_questions" };
    questions = parsed.data.map((q) => ({
      ...q,
      help: q.help || undefined,
      options: q.kind === "single" || q.kind === "multi" ? q.options : undefined,
    }));
  } catch {
    return { error: "invalid_questions" };
  }

  // Only one open round at a time: an unanswered round blocks a new one.
  const [open] = await db
    .select({ id: schema.requestRound.id })
    .from(schema.requestRound)
    .where(and(eq(schema.requestRound.requestId, req.id), isNull(schema.requestRound.answeredAt)));
  if (open) return { error: "generic" };

  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.requestRound)
    .where(eq(schema.requestRound.requestId, req.id));
  const message = optStr(form, "message", 4000);

  const [round] = await db
    .insert(schema.requestRound)
    .values({ requestId: req.id, position: n + 1, message, questions, sentById: user.id })
    .returning();
  await db
    .update(schema.request)
    .set({ status: "needs_info", updatedAt: new Date() })
    .where(eq(schema.request.id, req.id));
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "round_sent",
    body: message,
    meta: { roundId: round.id },
  });
  await notifyRoundSent(req, project, user, message, { position: round.position, questions });
  refresh();
  return { ok: "sent" };
}

export async function convertRequest(form: FormData) {
  const { locale, user, req, project } = await managed(form);
  if (req.status === "converted") return;

  const assigneeId = str(form, "assigneeId", 64) || null;
  const allowed = assigneeId ? await assignableUsers(req.projectId) : [];
  const safeAssignee = assigneeId && allowed.some((u) => u.id === assigneeId) ? assigneeId : null;

  // Claim the request and create its task in one transaction, so a double
  // submit cannot produce two tasks.
  const task = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(schema.request)
      .set({ status: "converted", updatedAt: new Date() })
      .where(and(eq(schema.request.id, req.id), ne(schema.request.status, "converted")))
      .returning({ id: schema.request.id });
    if (!claimed) return null;
    const [created] = await tx
      .insert(schema.task)
      .values({
        projectId: req.projectId,
        requestId: req.id,
        title: str(form, "title", 200) || req.title,
        description: req.description,
        priority: oneOf(str(form, "priority"), PRIORITIES, req.priority),
        assigneeId: safeAssignee,
        dueDate: dateOrNull(str(form, "dueDate", 10)),
        createdById: user.id,
      })
      .returning();
    return created;
  });
  if (!task) return;

  const note = optStr(form, "note", 4000);
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "converted",
    body: note,
    meta: { taskId: task.id, taskNumber: task.number },
  });
  await addEvent({ projectId: req.projectId, taskId: task.id, actorId: user.id, kind: "created", body: note });

  await notifyRequestDecision(req, project, user, "converted", { taskId: task.id, note });
  if (safeAssignee) await notifyAssigned({ kind: "task", id: task.id, title: task.title, number: task.number }, project, user, safeAssignee);
  refresh();
  redirect(`/${locale}/portal/tasks/${task.id}`);
}

export async function rejectRequest(form: FormData) {
  const { user, req, project } = await managed(form);
  if (req.status === "converted" || req.status === "rejected") return;
  const note = optStr(form, "note", 4000);
  await setStatus(req.id, req.projectId, user, req.status, "rejected", note);
  await notifyRequestDecision(req, project, user, "rejected", { note });
  refresh();
}

/* --------------------------- client actions --------------------------- */

export async function withdrawRequest(form: FormData) {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const { req } = await loadRequest(uuid(form, "requestId"));
  await requireProjectView(user, req.projectId);
  if (req.status === "converted" || req.status === "rejected" || req.status === "withdrawn") return;
  await setStatus(req.id, req.projectId, user, req.status, "withdrawn");
  refresh();
}

export async function answerRound(_prev: FormState, form: FormData): Promise<FormState> {
  const locale: Locale = localeOf(form);
  const user = await requireUser(locale);
  const roundId = uuid(form, "roundId");
  const [round] = await db.select().from(schema.requestRound).where(eq(schema.requestRound.id, roundId));
  if (!round || round.answeredAt) return { error: "generic" };
  const { req, project } = await loadRequest(round.requestId);
  await requireProjectView(user, req.projectId);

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
    return uploadError(err);
  }

  await db
    .update(schema.requestRound)
    .set({ answers, answeredById: user.id, answeredAt: new Date() })
    .where(eq(schema.requestRound.id, round.id));
  if (req.status === "needs_info") {
    await db
      .update(schema.request)
      .set({ status: "in_review", updatedAt: new Date() })
      .where(eq(schema.request.id, req.id));
  }
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "round_answered",
    meta: { roundId: round.id },
  });
  await notifyRoundAnswered(req, project, user, { position: round.position, questions: round.questions, answers });
  refresh();
  return { ok: "sent" };
}
