import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { acceptTask, postComment, sendTaskBack, submitAnswers, submitRequest, withdraw, type Notifier } from "../client-ops";
import { db, schema } from "../db";
import type { EventMeta, Project, Request as PortalRequest, Task, User } from "../db/schema";
import { DRAFT_ID_RE } from "../drafts";
import { str, UUID_RE } from "../form";
import { directFiles, listRequests, listTasks, roundsOf, timeline, userNames, type TimelineItem } from "../queries";
import { tidyDescription, titleFromDescription } from "../request-ai";
import { toRichHtml } from "../richtext";
import { attachmentResponse, maxUploadBytes, removeStored, saveInlineImage } from "../storage";
import { magnetAlert, magnetChatCount } from "../notify";
import { heartbeat, parseAlert } from "./magnet-alerts";

/**
 * The server-to-server API behind the «پشتیبانی» section of MagnetFood's
 * restaurant panel. Every restaurant is a project of the «مگنت‌فود» brand, and
 * its people do here exactly what a client does in the portal, through the
 * same functions (client-ops.ts).
 *
 * MagnetFood's API is the only caller. It decides who in the restaurant may use
 * the section and sends the shared MAGNET_API_TOKEN; without that variable the
 * whole API is off. A path names the restaurant, and everything else in it is
 * looked up inside that restaurant's project; only "alerts" and "heartbeat",
 * which are for MagnetFood's own team, name none (magnet-alerts.ts).
 */

const BRAND = "magnet";
const BRAND_NAME = "مگنت‌فود";
const LIST_LIMIT = 200;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status: number) => json({ error }, status);
const notFound = () => fail("not_found", 404);

/** Notifications go out after the answer, so a slow mail server doesn't hold the restaurant's form. */
const later: Notifier = async (send) => {
  after(() => send().catch((err) => console.error("[magnet] notify:", err)));
};

function authorized(req: Request) {
  const expected = process.env.MAGNET_API_TOKEN;
  if (!expected) return null;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

const projectKey = (tenant: string) => `${BRAND}:${tenant}`;

async function projectOf(tenant: string) {
  const [p] = await db.select().from(schema.project).where(eq(schema.project.externalId, projectKey(tenant)));
  return p ?? null;
}

/** The brand restaurants are filed under: the linked one, else one already named so, else a new one. */
async function magnetBrandId() {
  const linked = () => db.select({ id: schema.brand.id }).from(schema.brand).where(eq(schema.brand.externalId, BRAND));
  const [found] = await linked();
  if (found) return found.id;

  const [named] = await db
    .select({ id: schema.brand.id })
    .from(schema.brand)
    .where(
      and(
        isNull(schema.brand.externalId),
        // Any spelling: «مگنت‌فود», «مگنت فود», "Magnet Food".
        inArray(sql`lower(regexp_replace(${schema.brand.name}, '[[:space:]\u200c]', '', 'g'))`, ["مگنتفود", "magnetfood"]),
      ),
    )
    .limit(1);
  if (named) {
    await db.update(schema.brand).set({ externalId: BRAND }).where(eq(schema.brand.id, named.id));
    return named.id;
  }
  await db.insert(schema.brand).values({ name: BRAND_NAME, externalId: BRAND }).onConflictDoNothing();
  return (await linked())[0].id;
}

/** Creates or updates the restaurant's project. The brand's standing team joins it when it is created. */
async function putTenant(tenant: string, req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; slug?: unknown; active?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) return fail("name_required", 422);
  const slug = typeof body?.slug === "string" ? body.slug.slice(0, 100) : "";
  const status = body?.active === false ? "paused" : "active";

  const current = await projectOf(tenant);
  if (current) {
    // Archiving is the team's own decision; the restaurant's state doesn't undo it.
    const next = current.status === "archived" ? "archived" : status;
    if (current.name !== name || current.status !== next) {
      await db
        .update(schema.project)
        .set({ name, status: next, updatedAt: new Date() })
        .where(eq(schema.project.id, current.id));
      revalidatePath("/[locale]/portal", "layout");
    }
    return json({ projectId: current.id });
  }

  const brandId = await magnetBrandId();
  const created = await db.transaction(async (tx) => {
    const [p] = await tx
      .insert(schema.project)
      .values({
        brandId,
        name,
        status,
        description: `رستورانی روی پلتفرم مگنت‌فود (پنل مدیریت، صندوق، سفارش آنلاین و باشگاه مشتریان)${slug ? ` · ${slug}` : ""}`,
        externalId: projectKey(tenant),
      })
      .onConflictDoNothing({ target: schema.project.externalId })
      .returning({ id: schema.project.id });
    if (!p) return null;
    // A changed role or a deactivated account doesn't take someone off the list, so check both here.
    const team = await tx
      .select({ userId: schema.brandStaff.userId })
      .from(schema.brandStaff)
      .innerJoin(schema.user, eq(schema.user.id, schema.brandStaff.userId))
      .where(and(eq(schema.brandStaff.brandId, brandId), eq(schema.user.role, "staff"), eq(schema.user.active, true)));
    if (team.length) {
      await tx.insert(schema.projectMember).values(team.map(({ userId }) => ({ projectId: p.id, userId })));
    }
    return p;
  });
  revalidatePath("/[locale]/portal", "layout");
  return json({ projectId: created?.id ?? (await projectOf(tenant))!.id }, created ? 201 : 200);
}

/** The restaurant's person behind a write, as a user that can't sign in (see user.externalId). */
async function actorOf(tenant: string, form: FormData): Promise<User | null> {
  const id = str(form, "actorId", 20);
  if (!/^\d+$/.test(id)) return null;
  const name = str(form, "actorName", 120) || "کاربر رستوران";
  const [user] = await db
    .insert(schema.user)
    .values({
      id: randomUUID(),
      name,
      email: `magnet-${tenant}-${id}@magnetfood.invalid`,
      role: "client",
      active: false,
      externalId: `${projectKey(tenant)}:${id}`,
    })
    .onConflictDoUpdate({ target: schema.user.externalId, set: { name, updatedAt: new Date() } })
    .returning();
  return user;
}

/* ------------------------------ what goes out ------------------------------ */

type FileRow = { id: string; fileName: string; mimeType: string; size: number };
const fileOut = (f: FileRow) => ({ id: f.id, fileName: f.fileName, mimeType: f.mimeType, size: f.size });

const PLAIN_BODY = ["comment", "edited", "merged_in", "merged"];

function metaOut(m: EventMeta | null) {
  if (!m) return null;
  return {
    ...m,
    changes: m.changes?.map((c) =>
      c.field === "description" ? { ...c, from: toRichHtml(c.from), to: toRichHtml(c.to) } : c,
    ),
  };
}

const eventOut = (e: TimelineItem) => ({
  id: e.id,
  kind: e.kind,
  /** Which of the two a task's timeline entry is about: its request's events are in it too. */
  on: e.requestId ? "request" : "task",
  body: e.body && !PLAIN_BODY.includes(e.kind) ? toRichHtml(e.body) : e.body,
  meta: metaOut(e.meta),
  createdAt: e.createdAt,
  actor: e.actor ? { name: e.actor.name, team: e.actor.role !== "client" } : null,
  assignee: e.assignee?.name ?? null,
  files: e.files.map(fileOut),
});

const roundOut = (r: Awaited<ReturnType<typeof roundsOf>>[number]) => ({
  id: r.id,
  position: r.position,
  message: r.message,
  questions: r.questions,
  answers: r.answers,
  sentBy: r.sentBy,
  sentAt: r.sentAt,
  answeredBy: r.answeredBy,
  answeredAt: r.answeredAt,
  files: r.files.map(fileOut),
});

async function summary(project: Project) {
  const count = async (table: typeof schema.request | typeof schema.task, status: string) => {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(table)
      .where(and(eq(table.projectId, project.id), sql`${table.status} = ${status}`));
    return n;
  };
  const [questions, toTest] = await Promise.all([count(schema.request, "needs_info"), count(schema.task, "ready_for_test")]);
  return json({ questions, toTest });
}

async function overview(project: Project) {
  const [requests, tasks] = await Promise.all([
    listRequests(eq(schema.request.projectId, project.id), LIST_LIMIT),
    listTasks(eq(schema.task.projectId, project.id), LIST_LIMIT),
  ]);
  return json({
    requests: requests.map(({ id, number, title, type, status, priority, assigneeName, createdAt, updatedAt }) => ({
      id, number, title, type, status, priority, assigneeName, createdAt, updatedAt,
    })),
    tasks: tasks.map(({ id, number, title, status, priority, assigneeName, dueDate, updatedAt }) => ({
      id, number, title, status, priority, assigneeName, dueDate, updatedAt,
    })),
    maxFileBytes: maxUploadBytes(),
  });
}

async function requestDetail(req: PortalRequest) {
  const [files, rounds, events, names, [task], [mergedInto]] = await Promise.all([
    directFiles({ requestId: req.id }),
    roundsOf(req.id),
    timeline({ requestId: req.id }, false),
    userNames([req.createdById, req.assigneeId]),
    db
      .select({ id: schema.task.id, number: schema.task.number, status: schema.task.status })
      .from(schema.task)
      .where(eq(schema.task.requestId, req.id))
      .limit(1),
    req.mergedIntoId
      ? db
          .select({ id: schema.request.id, number: schema.request.number })
          .from(schema.request)
          .where(eq(schema.request.id, req.mergedIntoId))
      : Promise.resolve([]),
  ]);
  return json({
    id: req.id,
    number: req.number,
    type: req.type,
    title: req.title,
    description: toRichHtml(req.description),
    priority: req.priority,
    status: req.status,
    createdBy: names.get(req.createdById ?? "")?.name ?? null,
    assignee: names.get(req.assigneeId ?? "")?.name ?? null,
    createdAt: req.createdAt,
    updatedAt: req.updatedAt,
    task: task ?? null,
    mergedInto: mergedInto ?? null,
    files: files.map(fileOut),
    rounds: rounds.map(roundOut),
    timeline: events.map(eventOut),
  });
}

async function taskDetail(task: Task) {
  const [taskFiles, requestFiles, events, rounds, names, [req]] = await Promise.all([
    directFiles({ taskId: task.id }),
    task.requestId ? directFiles({ requestId: task.requestId }) : Promise.resolve([]),
    timeline({ taskId: task.id, requestId: task.requestId }, false),
    task.requestId ? roundsOf(task.requestId) : Promise.resolve([]),
    userNames([task.assigneeId]),
    task.requestId
      ? db
          .select({ id: schema.request.id, number: schema.request.number })
          .from(schema.request)
          .where(eq(schema.request.id, task.requestId))
      : Promise.resolve([]),
  ]);
  return json({
    id: task.id,
    number: task.number,
    title: task.title,
    description: toRichHtml(task.description),
    status: task.status,
    priority: task.priority,
    assignee: names.get(task.assigneeId ?? "")?.name ?? null,
    dueDate: task.dueDate,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    completedAt: task.completedAt,
    request: req ?? null,
    files: [...requestFiles, ...taskFiles].map(fileOut),
    rounds: rounds.map(roundOut),
    // The request's "converted" entry repeats the task's own "created" entry.
    timeline: events.filter((e) => !(e.requestId && e.kind === "converted")).map(eventOut),
  });
}

/* ------------------------------ lookups in the project ------------------------------ */

async function requestIn(project: Project, id: string) {
  const [r] = await db
    .select()
    .from(schema.request)
    .where(and(eq(schema.request.id, id), eq(schema.request.projectId, project.id)));
  return r ?? null;
}

async function taskIn(project: Project, id: string) {
  const [t] = await db
    .select()
    .from(schema.task)
    .where(and(eq(schema.task.id, id), eq(schema.task.projectId, project.id)));
  return t ?? null;
}

/** A file of the project the restaurant may see: not one on the team's internal notes. */
async function fileIn(project: Project, id: string) {
  const [row] = await db
    .select({ file: schema.attachment, internal: schema.event.internal })
    .from(schema.attachment)
    .leftJoin(schema.event, eq(schema.event.id, schema.attachment.eventId))
    .where(and(eq(schema.attachment.id, id), eq(schema.attachment.projectId, project.id)));
  return row && !row.internal ? row.file : null;
}

/** An image the restaurant put in a text and then replaced: still unattached, from the last day. */
async function deleteImage(project: Project, id: string) {
  const file = await fileIn(project, id);
  const [uploader] = file?.uploadedById
    ? await db.select({ externalId: schema.user.externalId }).from(schema.user).where(eq(schema.user.id, file.uploadedById))
    : [];
  const deletable =
    file &&
    uploader?.externalId?.startsWith(`${project.externalId}:`) &&
    !file.requestId && !file.taskId && !file.eventId && !file.roundId &&
    file.mimeType.startsWith("image/") &&
    Date.now() - file.createdAt.getTime() < 24 * 60 * 60 * 1000;
  if (!deletable) return notFound();
  await db.delete(schema.attachment).where(eq(schema.attachment.id, id));
  await removeStored(file.storageKey);
  return new Response(null, { status: 204 });
}

/* ------------------------------ routing ------------------------------ */

/** An operation's outcome as an answer; anything it refuses is the form's to show. */
function outcome(res: { error: string } | { id: string }, status = 200) {
  if ("error" in res) return fail(res.error, 422);
  revalidatePath("/[locale]/portal", "layout");
  return json(res, status);
}

/** `path` is what follows /api/integrations/magnet/: "tenants/<id>/…", "alerts" or "heartbeat". */
export async function handleMagnet(req: Request, path: string[]): Promise<Response> {
  const ok = authorized(req);
  if (ok === null) return fail("disabled", 503);
  if (!ok) return fail("unauthorized", 401);

  const [root, tenant, area, id, verb, extra]: (string | undefined)[] = path;
  if (path.length === 1 && req.method === "POST") {
    if (root === "heartbeat") {
      heartbeat();
      return json({ ok: true, chats: await magnetChatCount() });
    }
    if (root === "alerts") {
      const alert = parseAlert(await req.json().catch(() => null));
      if (!alert) return fail("bad_alert", 422);
      // Sent before the answer: MagnetFood keeps what did not arrive and sends it again.
      const { chats, reached } = await magnetAlert(alert);
      return chats > 0 && reached === 0 ? fail("not_delivered", 502) : json({ ok: true, chats: reached });
    }
  }
  if (root !== "tenants" || !tenant || !/^\d{1,12}$/.test(tenant) || extra !== undefined) return notFound();
  if (id !== undefined && area !== "ai" && !UUID_RE.test(id)) return notFound();
  const method = req.method;

  if (!area) return method === "PUT" ? putTenant(tenant, req) : notFound();

  const project = await projectOf(tenant);
  // Told apart from a missing item, so the caller can create the project and try again.
  if (!project) return fail("no_project", 404);

  if (method === "GET") {
    if (area === "summary" && !id) return summary(project);
    if (area === "overview" && !id) return overview(project);
    if (!id || verb) return notFound();
    if (area === "requests") {
      const item = await requestIn(project, id);
      return item ? requestDetail(item) : notFound();
    }
    if (area === "tasks") {
      const item = await taskIn(project, id);
      return item ? taskDetail(item) : notFound();
    }
    if (area === "files") {
      const file = await fileIn(project, id);
      return file ? attachmentResponse(file) : notFound();
    }
    return notFound();
  }
  if (method === "DELETE") return area === "files" && id && !verb ? deleteImage(project, id) : notFound();
  if (method !== "POST") return notFound();

  const form = await req.formData().catch(() => null);
  if (!form) return fail("bad_form", 400);
  const actor = await actorOf(tenant, form);
  if (!actor) return fail("actor_required", 422);

  if (area === "images" && !id) {
    const res = await saveInlineImage(form.get("file"), project.id, actor.id);
    return "error" in res ? fail(res.error, res.status) : json(res, 201);
  }

  if (area === "ai" && !verb) {
    const description = String(form.get("description") ?? "");
    if (id === "title") {
      return json(await titleFromDescription({ userId: actor.id, projectId: project.id, type: str(form, "type"), description }));
    }
    if (id === "description") return json(await tidyDescription({ userId: actor.id, description }));
    return notFound();
  }

  if (area === "requests" && !id) {
    const draft = str(form, "draftId", 64);
    const externalId = DRAFT_ID_RE.test(draft) ? `${projectKey(tenant)}:${draft}` : undefined;
    return outcome(await submitRequest(actor, project, form, { externalId, notify: later }), 201);
  }

  if (area === "requests" && id) {
    const item = await requestIn(project, id);
    if (!item) return notFound();
    if (verb === "comments") return outcome(await postComment(actor, { kind: "request", item }, project, form, later), 201);
    if (verb === "withdraw") return (await withdraw(actor, item)) ? outcome({ id }) : fail("closed", 409);
    if (verb === "answers") {
      const roundId = str(form, "roundId", 64);
      if (!UUID_RE.test(roundId)) return notFound();
      const [round] = await db
        .select()
        .from(schema.requestRound)
        .where(and(eq(schema.requestRound.id, roundId), eq(schema.requestRound.requestId, item.id)));
      if (!round) return notFound();
      if (round.answeredAt) return fail("closed", 409);
      return outcome(await submitAnswers(actor, round, item, project, form, later));
    }
    return notFound();
  }

  if (area === "tasks" && id) {
    const item = await taskIn(project, id);
    if (!item) return notFound();
    if (verb === "comments") return outcome(await postComment(actor, { kind: "task", item }, project, form, later), 201);
    if (verb !== "approve" && verb !== "changes") return notFound();
    if (item.status !== "ready_for_test") return fail("closed", 409);
    if (verb === "changes") return outcome(await sendTaskBack(actor, item, project, form, later));
    return (await acceptTask(actor, item, project, later)) ? outcome({ id }) : fail("closed", 409);
  }

  return notFound();
}
