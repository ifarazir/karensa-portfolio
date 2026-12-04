import "server-only";
import { createTranslator } from "next-intl";
import { and, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { escapeHtml, sendEmail, siteUrl } from "./email";
import fa from "../../../messages/portal/fa.json";
import en from "../../../messages/portal/en.json";
import type { Locale } from "./access";
import type { Project, TaskStatus, User } from "./db/schema";

type Recipient = Pick<User, "id" | "email" | "name" | "locale">;

function tr(locale: Locale) {
  return createTranslator({ locale, messages: { portal: locale === "en" ? en : fa }, namespace: "portal" });
}

const recipientCols = {
  id: schema.user.id,
  email: schema.user.email,
  name: schema.user.name,
  locale: schema.user.locale,
};

async function clientRecipients(projectId: string): Promise<Recipient[]> {
  return db
    .select(recipientCols)
    .from(schema.projectMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.projectMember.userId))
    .where(
      and(
        eq(schema.projectMember.projectId, projectId),
        eq(schema.user.role, "client"),
        eq(schema.user.active, true),
      ),
    );
}

/** The owner if there is one, otherwise the project's staff, otherwise the admins. */
async function teamRecipients(projectId: string, assigneeId?: string | null): Promise<Recipient[]> {
  if (assigneeId) {
    const rows = await db
      .select(recipientCols)
      .from(schema.user)
      .where(and(eq(schema.user.id, assigneeId), eq(schema.user.active, true)));
    if (rows.length) return rows;
  }
  const staff = await db
    .select(recipientCols)
    .from(schema.projectMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.projectMember.userId))
    .where(
      and(
        eq(schema.projectMember.projectId, projectId),
        eq(schema.user.role, "staff"),
        eq(schema.user.active, true),
      ),
    );
  if (staff.length) return staff;
  return db
    .select(recipientCols)
    .from(schema.user)
    .where(and(eq(schema.user.role, "admin"), eq(schema.user.active, true)));
}

function except(list: Recipient[], actorId?: string) {
  const seen = new Set<string>();
  return list.filter((r) => {
    if (r.id === actorId || seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

async function telegram(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
  } catch (err) {
    console.error("[portal] telegram failed:", err);
  }
}

const requestUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/requests/${id}`);
const taskUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/tasks/${id}`);

/* ------------------------------------------------------------------ */

export async function notifyInvite(opts: {
  email: string;
  locale: Locale;
  token: string;
  inviterName: string;
}) {
  const t = tr(opts.locale);
  await sendEmail(opts.email, t("email.inviteSubject"), {
    locale: opts.locale,
    heading: t("email.inviteHeading"),
    paragraphs: [t("email.inviteBody", { inviter: opts.inviterName })],
    cta: { label: t("email.inviteCta"), url: siteUrl(`/${opts.locale}/portal/invite/${opts.token}`) },
    footnote: t("email.inviteFoot"),
  });
}

export async function notifyAddedToProject(u: Recipient, project: Project) {
  const l = u.locale as Locale;
  const t = tr(l);
  await sendEmail(u.email, t("email.addedSubject", { project: project.name }), {
    locale: l,
    heading: project.name,
    paragraphs: [t("email.addedBody", { project: project.name })],
    cta: { label: t("email.openPortal"), url: siteUrl(`/${l}/portal/projects/${project.id}`) },
  });
}

type ReqInfo = { id: string; title: string; projectId: string; assigneeId: string | null };

export async function notifyNewRequest(req: ReqInfo, project: Project, actor: User) {
  const list = except(await teamRecipients(project.id, req.assigneeId), actor.id);
  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      return sendEmail(r.email, t("email.newRequestSubject", { project: project.name, title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.newRequestBody", { name: actor.name, project: project.name, title: req.title })],
        cta: { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
      });
    }),
  );
  await telegram(
    `<b>📝 New request · ${escapeHtml(project.name)}</b>\n${escapeHtml(req.title)}\n` +
      `by ${escapeHtml(actor.name)}\n${requestUrl("fa", req.id)}`,
  );
}

export async function notifyRoundSent(req: ReqInfo, project: Project, actor: User, message: string | null) {
  const list = except(await clientRecipients(project.id), actor.id);
  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      return sendEmail(r.email, t("email.roundSubject", { title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.roundBody", { title: req.title, project: project.name })],
        quote: message,
        cta: { label: t("email.roundCta"), url: requestUrl(l, req.id) },
      });
    }),
  );
}

export async function notifyRoundAnswered(req: ReqInfo, project: Project, actor: User) {
  const list = except(await teamRecipients(project.id, req.assigneeId), actor.id);
  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      return sendEmail(r.email, t("email.answeredSubject", { title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.answeredBody", { name: actor.name, title: req.title, project: project.name })],
        cta: { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
      });
    }),
  );
  await telegram(
    `<b>✅ Answers received · ${escapeHtml(project.name)}</b>\n${escapeHtml(req.title)}\n` +
      `by ${escapeHtml(actor.name)}\n${requestUrl("fa", req.id)}`,
  );
}

export async function notifyRequestDecision(
  req: ReqInfo,
  project: Project,
  actor: User,
  decision: "converted" | "rejected",
  opts: { taskId?: string; note?: string | null },
) {
  const list = except(await clientRecipients(project.id), actor.id);
  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      const converted = decision === "converted";
      return sendEmail(
        r.email,
        t(converted ? "email.convertedSubject" : "email.rejectedSubject", { title: req.title }),
        {
          locale: l,
          heading: req.title,
          paragraphs: [
            t(converted ? "email.convertedBody" : "email.rejectedBody", { title: req.title, project: project.name }),
          ],
          quote: opts.note,
          cta:
            converted && opts.taskId
              ? { label: t("email.viewTask"), url: taskUrl(l, opts.taskId) }
              : { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
        },
      );
    }),
  );
}

export async function notifyTaskStatus(
  task: { id: string; title: string },
  project: Project,
  actor: User,
  status: TaskStatus,
  note: string | null,
) {
  const list = except(await clientRecipients(project.id), actor.id);
  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      const label = t(`taskStatus.${status}`);
      return sendEmail(r.email, t("email.taskStatusSubject", { title: task.title, status: label }), {
        locale: l,
        heading: task.title,
        paragraphs: [t("email.taskStatusBody", { title: task.title, project: project.name, status: label })],
        quote: note,
        cta: { label: t("email.viewTask"), url: taskUrl(l, task.id) },
      });
    }),
  );
}

export async function notifyAssigned(
  item: { kind: "request" | "task"; id: string; title: string },
  project: Project,
  actor: User,
  assigneeId: string,
) {
  if (assigneeId === actor.id) return;
  const [r] = await db
    .select(recipientCols)
    .from(schema.user)
    .where(and(eq(schema.user.id, assigneeId), eq(schema.user.active, true)));
  if (!r) return;
  const l = r.locale as Locale;
  const t = tr(l);
  await sendEmail(r.email, t("email.assignedSubject", { title: item.title }), {
    locale: l,
    heading: item.title,
    paragraphs: [t("email.assignedBody", { name: actor.name, title: item.title, project: project.name })],
    cta:
      item.kind === "request"
        ? { label: t("email.viewRequest"), url: requestUrl(l, item.id) }
        : { label: t("email.viewTask"), url: taskUrl(l, item.id) },
  });
}

/**
 * A comment from the client goes to the team; a comment from the team goes to
 * the client. Internal notes are never emailed to clients.
 */
export async function notifyComment(
  item: { kind: "request" | "task"; id: string; title: string; assigneeId: string | null },
  project: Project,
  actor: User,
  body: string,
  internal: boolean,
) {
  const fromTeam = actor.role !== "client";
  let list: Recipient[];
  if (internal) {
    list = await teamRecipients(project.id, item.assigneeId);
  } else if (fromTeam) {
    list = await clientRecipients(project.id);
  } else {
    list = await teamRecipients(project.id, item.assigneeId);
  }
  list = except(list, actor.id);

  await Promise.all(
    list.map((r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      return sendEmail(r.email, t("email.commentSubject", { title: item.title }), {
        locale: l,
        heading: item.title,
        paragraphs: [t("email.commentBody", { name: actor.name, title: item.title, project: project.name })],
        quote: body.length > 600 ? `${body.slice(0, 600)}…` : body,
        cta:
          item.kind === "request"
            ? { label: t("email.viewRequest"), url: requestUrl(l, item.id) }
            : { label: t("email.viewTask"), url: taskUrl(l, item.id) },
      });
    }),
  );

  if (!fromTeam) {
    await telegram(
      `<b>💬 Client message · ${escapeHtml(project.name)}</b>\n${escapeHtml(item.title)}\n` +
        `${escapeHtml(actor.name)}: ${escapeHtml(body.slice(0, 300))}\n` +
        (item.kind === "request" ? requestUrl("fa", item.id) : taskUrl("fa", item.id)),
    );
  }
}

