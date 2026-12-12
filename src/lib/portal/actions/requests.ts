"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, count, eq, inArray, isNull, notInArray } from "drizzle-orm";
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
  type FieldChange,
  type Question,
  type Request,
  type User,
} from "../db/schema";
import { DRAFT_ID_RE } from "../drafts";
import { addEvent } from "../events";
import { dateOrNull, localeOf, oneOf, optStr, str, uuid, type FormState } from "../form";
import {
  notifyAssigned,
  notifyNewRequest,
  notifyRequestEdited,
  notifyRequestMerged,
  notifyRequestDecision,
  notifyRoundAnswered,
  notifyRoundSent,
} from "../notify";
import { mergeCandidates } from "../queries";
import { richTextFrom, richTextToPlain, sanitizeRichText, toRichHtml } from "../richtext";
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
  const files = filesFrom(form, "files");
  if (!title) return { error: "missing_fields" };
  // Attached files can carry the whole request (a brief, a screenshot), so the text is optional then.
  if (!description && files.length === 0) return { error: "missing_description" };

  let id: string;
  try {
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
  // Echo the form's draft id so the next page can drop the draft that was just sent.
  const draftId = str(form, "draftId", 64);
  redirect(`/${locale}/portal/requests/${id}${DRAFT_ID_RE.test(draftId) ? `?draft=${draftId}` : ""}`);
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
  if (req.status === "converted" || req.status === "merged") return;

  const assigneeId = str(form, "assigneeId", 64) || null;
  const allowed = assigneeId ? await assignableUsers(req.projectId) : [];
  const safeAssignee = assigneeId && allowed.some((u) => u.id === assigneeId) ? assigneeId : null;

  // Claim the request and create its task in one transaction, so a double
  // submit cannot produce two tasks.
  const task = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(schema.request)
      .set({ status: "converted", updatedAt: new Date() })
      .where(and(eq(schema.request.id, req.id), notInArray(schema.request.status, ["converted", "merged"])))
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

  const note = richTextFrom(form, "note") || null;
  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "converted",
    body: note,
    meta: { taskId: task.id, taskNumber: task.number },
  });
  await addEvent({ projectId: req.projectId, taskId: task.id, actorId: user.id, kind: "created", body: note });

  await notifyRequestDecision(req, project, user, "converted", { taskId: task.id, note: note && richTextToPlain(note) });
  if (safeAssignee) await notifyAssigned({ kind: "task", id: task.id, title: task.title, number: task.number }, project, user, safeAssignee);
  refresh();
  redirect(`/${locale}/portal/tasks/${task.id}`);
}

/** Rich text in one canonical form, so editor markup and stored markup compare equal. */
function canonical(html: string) {
  return sanitizeRichText(toRichHtml(html)).replace(/\s+/g, " ").trim();
}

/**
 * The team edits a request's title, type, priority or description. Every
 * changed field is kept on the timeline with its old and new value and the
 * reason, so the client sees what was changed and why.
 *
 * The form also posts the values it was opened with (orig_*). A field the
 * editor left as it was keeps whatever is stored now, so a dialog opened
 * before someone else's edit can't quietly undo it.
 */
export async function editRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, req, project } = await managed(form);
  if (req.status === "merged" || req.status === "converted") return { error: "generic" };

  const title = str(form, "title", 200);
  const description = richTextFrom(form, "description");
  if (!title) return { error: "missing_fields" };
  if (!description) {
    // A request sent with files and no text may stay without text (see createRequest).
    const [{ n }] = await db
      .select({ n: count() })
      .from(schema.attachment)
      .where(eq(schema.attachment.requestId, req.id));
    if (n === 0) return { error: "missing_description" };
  }
  const submitted = {
    title,
    type: oneOf(str(form, "type"), REQUEST_TYPES, req.type),
    priority: oneOf(str(form, "priority"), PRIORITIES, req.priority),
  };
  const orig = {
    title: form.has("orig_title") ? str(form, "orig_title", 200) : req.title,
    type: form.has("orig_type") ? str(form, "orig_type", 40) : req.type,
    priority: form.has("orig_priority") ? str(form, "orig_priority", 40) : req.priority,
  };
  const origDescription = form.has("orig_description") ? String(form.get("orig_description")) : req.description;
  const descriptionTouched = canonical(description) !== canonical(origDescription);
  const reason = optStr(form, "reason", 4000);

  const result = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(schema.request).where(eq(schema.request.id, req.id)).for("update");
    if (!current || current.status === "merged" || current.status === "converted") return null;

    const changes: FieldChange[] = [];
    const next: Partial<typeof submitted> & { description?: string } = {};
    for (const field of ["title", "type", "priority"] as const) {
      if (submitted[field] === orig[field] || submitted[field] === current[field]) continue;
      changes.push({ field, from: current[field], to: submitted[field] });
      Object.assign(next, { [field]: submitted[field] });
    }
    const before = toRichHtml(current.description);
    if (descriptionTouched && canonical(description) !== canonical(before)) {
      changes.push({ field: "description", from: before, to: description });
      next.description = description;
    }
    if (changes.length === 0) return { current, changes };

    await tx
      .update(schema.request)
      .set({ ...next, updatedAt: new Date() })
      .where(eq(schema.request.id, req.id));
    return { current: { ...current, ...next }, changes };
  });
  if (!result) return { error: "generic" };
  const { current, changes } = result;
  if (changes.length === 0) return { error: "no_changes" };

  await addEvent({
    projectId: req.projectId,
    requestId: req.id,
    actorId: user.id,
    kind: "edited",
    body: reason,
    meta: { changes },
  });
  await notifyRequestEdited(current, project, user, changes, reason);
  refresh();
  return { ok: "saved" };
}

const CLOSED_FOR_MERGE = ["converted", "merged", "rejected", "withdrawn"] as const;

/**
 * Folds another request of the same project into this one. The other request
 * is not deleted: it is marked "merged" and points here, so links to it and
 * its conversation keep working. Its description can be appended here and
 * its files moved over; the team can then trim the description with an edit.
 * An unanswered question round moves here too, so the client can still
 * answer it.
 */
export async function mergeRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, req, project } = await managed(form);
  if ((CLOSED_FOR_MERGE as readonly string[]).includes(req.status)) return { error: "generic" };
  const sourceId = str(form, "sourceId", 64);
  const candidates = await mergeCandidates(req.id, req.projectId);
  if (!candidates.some((c) => c.id === sourceId)) return { error: "pick_request" };

  const appendDescription = form.get("appendDescription") === "on";
  const moveFiles = form.get("moveFiles") === "on";
  const reason = optStr(form, "reason", 4000);

  type Outcome = { error: string } | { source: Request; target: Request; changes: FieldChange[] };
  const result: Outcome = await db.transaction(async (tx) => {
    // Lock both rows in one statement, in id order: two opposite merges then
    // queue up instead of each claiming the other's request.
    const rows = await tx
      .select()
      .from(schema.request)
      .where(inArray(schema.request.id, [req.id, sourceId]))
      .orderBy(asc(schema.request.id))
      .for("update");
    const target = rows.find((r) => r.id === req.id);
    const source = rows.find((r) => r.id === sourceId);
    if (!target || (CLOSED_FOR_MERGE as readonly string[]).includes(target.status)) return { error: "generic" };
    if (!source || source.projectId !== target.projectId || source.status === "converted" || source.status === "merged") {
      return { error: "pick_request" };
    }

    const openRound = (requestId: string) =>
      tx
        .select({ id: schema.requestRound.id })
        .from(schema.requestRound)
        .where(and(eq(schema.requestRound.requestId, requestId), isNull(schema.requestRound.answeredAt)));
    const [sourceOpen] = await openRound(source.id);
    if (sourceOpen) {
      const [targetOpen] = await openRound(target.id);
      if (targetOpen) return { error: "both_open_rounds" };
    }

    await tx
      .update(schema.request)
      .set({ status: "merged", mergedIntoId: target.id, updatedAt: new Date() })
      .where(eq(schema.request.id, source.id));

    const changes: FieldChange[] = [];
    const patch: Partial<Request> = { updatedAt: new Date() };
    if (appendDescription && richTextToPlain(source.description)) {
      const before = toRichHtml(target.description);
      // Title first, so dir="auto" takes the title's direction rather than the Latin "R-".
      const heading = `<h3 dir="auto">${escapeText(source.title)} (R-${source.number})</h3>`;
      const after = sanitizeRichText(`${before}<hr>${heading}${toRichHtml(source.description)}`);
      changes.push({ field: "description", from: before, to: after });
      patch.description = after;
    }
    if (sourceOpen) {
      const [{ n }] = await tx
        .select({ n: count() })
        .from(schema.requestRound)
        .where(eq(schema.requestRound.requestId, target.id));
      await tx
        .update(schema.requestRound)
        .set({ requestId: target.id, position: n + 1 })
        .where(eq(schema.requestRound.id, sourceOpen.id));
      // Attachments of an open round are not there yet; answers land on the target.
      if (target.status === "submitted" || target.status === "in_review") patch.status = "needs_info";
    }
    await tx.update(schema.request).set(patch).where(eq(schema.request.id, target.id));

    if (moveFiles) {
      await tx
        .update(schema.attachment)
        .set({ requestId: target.id })
        .where(
          and(
            eq(schema.attachment.requestId, source.id),
            isNull(schema.attachment.eventId),
            isNull(schema.attachment.roundId),
          ),
        );
    }
    return { source, target: { ...target, ...patch }, changes };
  });
  if ("error" in result) return { error: result.error };
  const { source, target, changes } = result;

  await addEvent({
    projectId: target.projectId,
    requestId: target.id,
    actorId: user.id,
    kind: "merged_in",
    body: reason,
    meta: {
      requestId: source.id,
      requestNumber: source.number,
      requestTitle: source.title,
      changes: changes.length ? changes : undefined,
    },
  });
  await addEvent({
    projectId: target.projectId,
    requestId: source.id,
    actorId: user.id,
    kind: "merged",
    body: reason,
    // `source` is the row as locked before the merge, so this is its old status.
    meta: { requestId: target.id, requestNumber: target.number, requestTitle: target.title, from: source.status },
  });
  await notifyRequestMerged(source, target, project, user, reason);
  refresh();
  return { ok: "merged" };
}

function escapeText(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function rejectRequest(form: FormData) {
  const { user, req, project } = await managed(form);
  if (req.status === "converted" || req.status === "rejected" || req.status === "merged") return;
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
  if (["converted", "rejected", "withdrawn", "merged"].includes(req.status)) return;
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
  if (req.status === "merged") return { error: "generic" };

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
