import "server-only";
import { createTranslator } from "next-intl";
import { and, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { sendEmail, siteUrl } from "./email";
import fa from "../../../messages/portal/fa.json";
import en from "../../../messages/portal/en.json";
import type { Locale } from "./access";
import type { Answers, Brand, BrandService, BrandWallet, EmailTopic, FieldChange, Priority, Project, PushSubscription, Question, Request, RequestType, TaskStatus, User } from "./db/schema";
import { fmtDate, fmtMoney, fmtNum } from "./format";
import { effectiveMin } from "./wallet-runway";
import { cardToPush, sendPush, subscriptionsOf } from "./push";
import { richTextToPlain } from "./richtext";
import { sendTelegramCard, teamChatId, type TelegramCard, type Tone } from "./telegram";
import { baleConfigured, baleTeamChatId, sendBaleCard } from "./bale";
import { sendToGroup } from "./telegram-group";

/**
 * Every notification goes out by email, as a card in the private Telegram
 * and Bale chats of people who linked those bots, and as a web push to every
 * device they turned it on for (account page), in their own language. A few
 * events also post to the team's chats (TELEGRAM_CHAT_ID, BALE_CHAT_ID), and
 * whatever the client may see also goes to the project's Telegram group.
 */

type Recipient = Pick<User, "id" | "email" | "name" | "locale" | "telegramChatId" | "baleChatId" | "emailOff">;
type T = ReturnType<typeof tr>;

function tr(locale: Locale) {
  return createTranslator({ locale, messages: { portal: locale === "en" ? en : fa }, namespace: "portal" });
}

const recipientCols = {
  id: schema.user.id,
  email: schema.user.email,
  name: schema.user.name,
  locale: schema.user.locale,
  telegramChatId: schema.user.telegramChatId,
  baleChatId: schema.user.baleChatId,
  emailOff: schema.user.emailOff,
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

async function recipientById(id: string) {
  const [r] = await db
    .select(recipientCols)
    .from(schema.user)
    .where(and(eq(schema.user.id, id), eq(schema.user.active, true)));
  return r ?? null;
}

function except(list: Recipient[], actorId?: string) {
  const seen = new Set<string>();
  return list.filter((r) => {
    if (r.id === actorId || seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

const requestUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/requests/${id}`);
const taskUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/tasks/${id}`);
const projectUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/projects/${id}`);

/**
 * Sends each recipient their email (unless they turned `topic` off on the
 * account page) and, if they set them up, their Telegram
 * and Bale cards and a push to each of their devices.
 * `team` also posts the card (in Persian) to the team chats; a recipient whose
 * own chat is a team chat then isn't sent it twice. `group` posts it to that
 * project's Telegram group, in the group's language: pass it only for events
 * the client may see.
 */
async function deliver(
  list: Recipient[],
  topic: EmailTopic,
  email: ((r: Recipient, l: Locale, t: T) => Promise<void>) | null,
  card: ((l: Locale, t: T) => TelegramCard) | null,
  opts: { team?: boolean; group?: Project } = {},
) {
  const team = opts.team ? teamChatId() : null;
  const baleTeam = opts.team ? baleTeamChatId() : null;
  const devices = card
    ? await subscriptionsOf(list.map((r) => r.id)).catch(() => new Map<string, PushSubscription[]>())
    : new Map<string, PushSubscription[]>();
  await Promise.all(
    list.map(async (r) => {
      const l = r.locale as Locale;
      const t = tr(l);
      const subs = devices.get(r.id) ?? [];
      const chat = r.telegramChatId && r.telegramChatId !== team ? r.telegramChatId : null;
      const bale = r.baleChatId && r.baleChatId !== baleTeam ? r.baleChatId : null;
      const c = card && (chat || bale || subs.length) ? card(l, t) : null;
      await Promise.all([
        r.emailOff.includes(topic) ? undefined : email?.(r, l, t),
        c && chat ? sendTelegramCard(c, chat) : undefined,
        c && bale ? sendBaleCard(c, bale) : undefined,
        c && subs.length ? sendPush(subs, cardToPush(c)).catch((err) => console.error("[portal] push:", err)) : undefined,
      ]);
    }),
  );
  if (card && (team || baleTeam)) {
    const c = card("fa", tr("fa"));
    await Promise.all([team && sendTelegramCard(c, team), baleTeam && sendBaleCard(c, baleTeam)]);
  }
  const group = opts.group?.telegramGroupChatId;
  if (card && group && group !== team) {
    const gl: Locale = opts.group?.telegramGroupLocale ?? "fa";
    const c = card(gl, tr(gl));
    await sendToGroup(group, (chatId) => sendTelegramCard(c, chatId, { throwErrors: true }));
  }
}

/* --------------------------- card pieces --------------------------- */

const PRIORITY_TONE: Record<Priority, Tone> = { low: "neutral", normal: "neutral", high: "warn", urgent: "danger" };
const TASK_TONE: Record<TaskStatus, Tone> = {
  todo: "neutral",
  in_progress: "info",
  ready_for_test: "warn",
  done: "success",
  on_hold: "danger",
};

type Item = { kind: "request" | "task"; id: string; title: string; number?: number };

async function projectContext(project: Project) {
  if (!project.brandId) return [project.name];
  const [b] = await db
    .select({ name: schema.brand.name })
    .from(schema.brand)
    .where(eq(schema.brand.id, project.brandId));
  return b ? [b.name, project.name] : [project.name];
}

const now = (l: Locale, t: T) => ({ icon: "🕘", label: t("telegram.time"), value: fmtDate(new Date(), l, true) });
const person = (t: T, key: "createdBy" | "answeredBy" | "sender" | "by", name: string) => ({
  icon: "👤",
  label: t(`telegram.${key}`),
  value: name,
});
const files = (l: Locale, t: T, n: number) => (n ? [{ text: `📎 ${t("telegram.files", { n: fmtNum(n, l) })}` }] : []);

/** The parts every item card shares: where, what, links. */
function itemCard(
  l: Locale,
  t: T,
  context: string[],
  project: Project,
  item: Item,
  rest: Pick<TelegramCard, "emoji" | "kicker" | "accent" | "chips" | "facts" | "section">,
): TelegramCard {
  const url = item.kind === "request" ? requestUrl(l, item.id) : taskUrl(l, item.id);
  return {
    locale: l,
    context,
    title: item.title,
    reference: item.number ? `${item.kind === "request" ? "R" : "T"}-${fmtNum(item.number, l)}` : undefined,
    url,
    buttons: [
      { text: `🔗 ${t(item.kind === "request" ? "telegram.openRequest" : "telegram.openTask")}`, url },
      { text: `📁 ${t("telegram.openProject")}`, url: projectUrl(l, project.id) },
    ],
    labels: { more: t("telegram.more"), less: t("telegram.less"), copy: t("telegram.copy"), copied: t("telegram.copied") },
    ...rest,
  };
}

function answerText(l: Locale, t: T, q: Question, value: string | string[] | undefined) {
  if (value === undefined || (Array.isArray(value) && value.length === 0)) return `— ${t("telegram.noAnswer")}`;
  if (q.kind === "file") return `📎 ${t("telegram.files", { n: fmtNum(Array.isArray(value) ? value.length : 1, l) })}`;
  if (q.kind === "yesno") return value === "yes" ? t("common.yes") : t("common.no");
  return Array.isArray(value) ? value.join(l === "fa" ? "، " : ", ") : value;
}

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
  }, { transactional: true });
}

export async function notifyAddedToProject(u: Pick<User, "id">, project: Project) {
  const r = await recipientById(u.id);
  if (!r) return;
  const context = await projectContext(project);
  await deliver(
    [r],
    "project",
    (r, l, t) =>
      sendEmail(r.email, t("email.addedSubject", { project: project.name }), {
        locale: l,
        heading: project.name,
        paragraphs: [t("email.addedBody", { project: project.name })],
        cta: { label: t("email.openPortal"), url: projectUrl(l, project.id) },
      }),
    (l, t) => ({
      locale: l,
      emoji: "📁",
      kicker: t("telegram.addedToProject"),
      accent: "#0ea5e9",
      context: context.slice(0, -1),
      title: project.name,
      chips: [],
      facts: [now(l, t)],
      url: projectUrl(l, project.id),
      buttons: [{ text: `📁 ${t("telegram.openProject")}`, url: projectUrl(l, project.id) }],
      labels: { more: t("telegram.more"), less: t("telegram.less"), copy: t("telegram.copy"), copied: t("telegram.copied") },
    }),
  );
}

type ReqInfo = { id: string; title: string; projectId: string; assigneeId: string | null; number?: number };

const reqItem = (req: ReqInfo): Item => ({ kind: "request", id: req.id, title: req.title, number: req.number });

export async function notifyNewRequest(req: Request, project: Project, actor: User, fileCount = 0) {
  const list = except(await teamRecipients(project.id, req.assigneeId), actor.id);
  const context = await projectContext(project);
  await deliver(
    list,
    "request",
    (r, l, t) =>
      sendEmail(r.email, t("email.newRequestSubject", { project: project.name, title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.newRequestBody", { name: actor.name, project: project.name, title: req.title })],
        cta: { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, reqItem(req), {
        emoji: "📝",
        kicker: t("telegram.newRequest"),
        accent: "#3b82f6",
        chips: [
          { text: t(`requestType.${req.type}`), tone: "info" },
          { text: `${t("telegram.priority")}: ${t(`priority.${req.priority}`)}`, tone: PRIORITY_TONE[req.priority] },
          ...files(l, t, fileCount),
        ],
        facts: [person(t, "createdBy", actor.name), { ...now(l, t), value: fmtDate(req.createdAt, l, true) }],
        section: richTextToPlain(req.description)
          ? { icon: "📄", label: t("telegram.description"), text: richTextToPlain(req.description) }
          : undefined,
      }),
    { team: true, group: project },
  );
}

export async function notifyRoundSent(
  req: ReqInfo,
  project: Project,
  actor: User,
  message: string | null,
  round: { position: number; questions: Question[] },
) {
  const list = except(await clientRecipients(project.id), actor.id);
  const context = await projectContext(project);
  await deliver(
    list,
    "questions",
    (r, l, t) =>
      sendEmail(r.email, t("email.roundSubject", { title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.roundBody", { title: req.title, project: project.name })],
        quote: message,
        cta: { label: t("email.roundCta"), url: requestUrl(l, req.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, reqItem(req), {
        emoji: "❓",
        kicker: t("telegram.roundSent"),
        accent: "#f59e0b",
        chips: [
          { text: t("telegram.round", { n: fmtNum(round.position, l) }), tone: "warn" },
          { text: t("telegram.questionCount", { n: fmtNum(round.questions.length, l) }) },
        ],
        facts: [person(t, "sender", actor.name), now(l, t)],
        section: {
          icon: "📋",
          label: t("telegram.questions"),
          text: [message, round.questions.map((q) => `• ${q.label}`).join("\n")].filter(Boolean).join("\n\n"),
        },
      }),
    { group: project },
  );
}

export async function notifyRoundAnswered(
  req: Request,
  project: Project,
  actor: User,
  round: { position: number; questions: Question[]; answers: Answers },
) {
  const list = except(await teamRecipients(project.id, req.assigneeId), actor.id);
  const context = await projectContext(project);
  const answered = round.questions.filter((q) => round.answers[q.id] !== undefined).length;
  await deliver(
    list,
    "questions",
    (r, l, t) =>
      sendEmail(r.email, t("email.answeredSubject", { title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [t("email.answeredBody", { name: actor.name, title: req.title, project: project.name })],
        cta: { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
      }),
    (l, t) => {
      const entries = round.questions.map((q) => ({ label: q.label, value: answerText(l, t, q, round.answers[q.id]) }));
      return itemCard(l, t, context, project, reqItem(req), {
        emoji: "✅",
        kicker: t("telegram.answered"),
        accent: "#16a34a",
        chips: [
          { text: t("telegram.round", { n: fmtNum(round.position, l) }), tone: "success" },
          {
            text: t("telegram.answeredCount", { n: fmtNum(answered, l), total: fmtNum(round.questions.length, l) }),
          },
        ],
        facts: [person(t, "answeredBy", actor.name), now(l, t)],
        section: {
          icon: "📋",
          label: t("telegram.answers"),
          text: entries.map((x) => `• ${x.label}\n${x.value}`).join("\n\n"),
          entries,
        },
      });
    },
    { team: true, group: project },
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
  const context = await projectContext(project);
  const converted = decision === "converted";
  await deliver(
    list,
    "request",
    (r, l, t) =>
      sendEmail(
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
      ),
    (l, t) => {
      const card = itemCard(l, t, context, project, reqItem(req), {
        emoji: converted ? "🎯" : "⛔️",
        kicker: t(converted ? "telegram.converted" : "telegram.rejected"),
        accent: converted ? "#16a34a" : "#dc2626",
        chips: [{ text: t(`requestStatus.${decision}`), tone: converted ? "success" : "danger" }],
        facts: [person(t, "by", actor.name), now(l, t)],
        section: opts.note ? { icon: "💬", label: t("telegram.note"), text: opts.note } : undefined,
      });
      if (converted && opts.taskId) {
        card.buttons = [{ text: `🔗 ${t("telegram.openTask")}`, url: taskUrl(l, opts.taskId) }, ...card.buttons];
      }
      return card;
    },
    { group: project },
  );
}

/** "Priority: from Normal to Low", one line per edited field, in the reader's language. */
function changeLines(t: T, changes: FieldChange[]) {
  return changes.map((c) => {
    if (c.field === "description") return t("edit.descriptionChanged");
    const value = (v: string) =>
      c.field === "type"
        ? t(`requestType.${v as RequestType}`)
        : c.field === "priority"
          ? t(`priority.${v as Priority}`)
          : v;
    return t("edit.changeLine", { field: t(`request.${c.field}`), from: value(c.from), to: value(c.to) });
  });
}

/** The team edited a request: the client hears what changed and why. */
export async function notifyRequestEdited(
  req: ReqInfo,
  project: Project,
  actor: User,
  changes: FieldChange[],
  reason: string | null,
) {
  const list = except(await clientRecipients(project.id), actor.id);
  const context = await projectContext(project);
  await deliver(
    list,
    "request",
    (r, l, t) =>
      sendEmail(r.email, t("email.editedSubject", { title: req.title }), {
        locale: l,
        heading: req.title,
        paragraphs: [
          t("email.editedBody", { name: actor.name, title: req.title, project: project.name }),
          ...changeLines(t, changes),
        ],
        quote: reason,
        cta: { label: t("email.viewRequest"), url: requestUrl(l, req.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, reqItem(req), {
        emoji: "✏️",
        kicker: t("telegram.edited"),
        accent: "#0ea5e9",
        chips: [],
        facts: [person(t, "by", actor.name), now(l, t)],
        section: {
          icon: "📝",
          label: t("telegram.editChanges"),
          text: [...changeLines(t, changes), ...(reason ? ["", `💬 ${reason}`] : [])].join("\n"),
        },
      }),
    { group: project },
  );
}

/** A request was folded into another: the client is pointed at the one that stays. */
export async function notifyRequestMerged(
  source: ReqInfo,
  target: ReqInfo,
  project: Project,
  actor: User,
  reason: string | null,
) {
  const list = except(await clientRecipients(project.id), actor.id);
  const context = await projectContext(project);
  const vars = (l: Locale) => ({
    title: source.title,
    target: target.title,
    ref: `R-${fmtNum(target.number ?? 0, l)}`,
    project: project.name,
  });
  await deliver(
    list,
    "request",
    (r, l, t) =>
      sendEmail(r.email, t("email.mergedSubject", { title: source.title }), {
        locale: l,
        heading: source.title,
        paragraphs: [t("email.mergedBody", vars(l))],
        quote: reason,
        cta: { label: t("email.viewRequest"), url: requestUrl(l, target.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, reqItem(target), {
        emoji: "🔗",
        kicker: t("telegram.merged"),
        accent: "#8b5cf6",
        chips: [{ text: `R-${fmtNum(source.number ?? 0, l)} → R-${fmtNum(target.number ?? 0, l)}`, tone: "info" }],
        facts: [person(t, "by", actor.name), now(l, t)],
        section: {
          icon: "🔗",
          label: t("telegram.note"),
          text: [t("email.mergedBody", vars(l)), ...(reason ? ["", `💬 ${reason}`] : [])].join("\n"),
        },
      }),
    { group: project },
  );
}

export async function notifyTaskStatus(
  task: { id: string; title: string; number?: number },
  project: Project,
  actor: User,
  status: TaskStatus,
  note: string | null,
) {
  const list = except(await clientRecipients(project.id), actor.id);
  const context = await projectContext(project);
  await deliver(
    list,
    "task",
    (r, l, t) => {
      const label = t(`taskStatus.${status}`);
      return sendEmail(r.email, t("email.taskStatusSubject", { title: task.title, status: label }), {
        locale: l,
        heading: task.title,
        paragraphs: [t("email.taskStatusBody", { title: task.title, project: project.name, status: label })],
        quote: note,
        cta: { label: t("email.viewTask"), url: taskUrl(l, task.id) },
      });
    },
    (l, t) =>
      itemCard(l, t, context, project, { kind: "task", ...task }, {
        emoji: status === "done" ? "🏁" : "🔄",
        kicker: t("telegram.taskStatus"),
        accent: "#6366f1",
        chips: [{ text: t(`taskStatus.${status}`), tone: TASK_TONE[status] }],
        facts: [person(t, "by", actor.name), now(l, t)],
        section: note ? { icon: "💬", label: t("telegram.note"), text: note } : undefined,
      }),
    { group: project },
  );
}

/** A client approved a task that was ready for test, or sent it back with what to fix. */
export async function notifyTaskReview(
  task: { id: string; title: string; number?: number; assigneeId: string | null },
  project: Project,
  actor: User,
  approved: boolean,
  changes: string | null,
  fileCount = 0,
) {
  const list = except(await teamRecipients(project.id, task.assigneeId), actor.id);
  const context = await projectContext(project);
  const text = changes ? richTextToPlain(changes) : "";
  await deliver(
    list,
    "task",
    (r, l, t) =>
      sendEmail(
        r.email,
        t(approved ? "email.taskApprovedSubject" : "email.taskChangesSubject", { title: task.title }),
        {
          locale: l,
          heading: task.title,
          paragraphs: [
            t(approved ? "email.taskApprovedBody" : "email.taskChangesBody", {
              name: actor.name,
              title: task.title,
              project: project.name,
            }),
          ],
          quote: text ? (text.length > 600 ? `${text.slice(0, 600)}…` : text) : null,
          cta: { label: t("email.viewTask"), url: taskUrl(l, task.id) },
        },
      ),
    (l, t) =>
      itemCard(l, t, context, project, { kind: "task", ...task }, {
        emoji: approved ? "✅" : "🛠️",
        kicker: t(approved ? "telegram.taskApproved" : "telegram.taskChanges"),
        accent: approved ? "#16a34a" : "#f59e0b",
        chips: [
          { text: t(`taskStatus.${approved ? "done" : "in_progress"}`), tone: TASK_TONE[approved ? "done" : "in_progress"] },
          ...files(l, t, fileCount),
        ],
        facts: [person(t, "by", actor.name), now(l, t)],
        section: text ? { icon: "🛠️", label: t("telegram.changes"), text } : undefined,
      }),
    { team: true, group: project },
  );
}

export async function notifyAssigned(item: Item, project: Project, actor: User, assigneeId: string) {
  if (assigneeId === actor.id) return;
  const r = await recipientById(assigneeId);
  if (!r) return;
  const context = await projectContext(project);
  await deliver(
    [r],
    "assigned",
    (r, l, t) =>
      sendEmail(r.email, t("email.assignedSubject", { title: item.title }), {
        locale: l,
        heading: item.title,
        paragraphs: [t("email.assignedBody", { name: actor.name, title: item.title, project: project.name })],
        cta:
          item.kind === "request"
            ? { label: t("email.viewRequest"), url: requestUrl(l, item.id) }
            : { label: t("email.viewTask"), url: taskUrl(l, item.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, item, {
        emoji: "📌",
        kicker: t("telegram.assigned"),
        accent: "#0ea5e9",
        chips: [{ text: t(item.kind === "request" ? "telegram.request" : "telegram.task"), tone: "info" }],
        facts: [person(t, "by", actor.name), now(l, t)],
      }),
  );
}

/**
 * A comment from the client goes to the team; a comment from the team goes to
 * the client. Internal notes go to the team only.
 */
export async function notifyComment(
  item: Item & { assigneeId: string | null },
  project: Project,
  actor: User,
  body: string,
  internal: boolean,
  fileCount = 0,
) {
  const fromTeam = actor.role !== "client";
  const list = except(
    internal || !fromTeam ? await teamRecipients(project.id, item.assigneeId) : await clientRecipients(project.id),
    actor.id,
  );
  const context = await projectContext(project);
  const kicker = internal ? "telegram.internalNote" : fromTeam ? "telegram.teamMessage" : "telegram.clientMessage";

  await deliver(
    list,
    "comment",
    (r, l, t) =>
      sendEmail(r.email, t("email.commentSubject", { title: item.title }), {
        locale: l,
        heading: item.title,
        paragraphs: [t("email.commentBody", { name: actor.name, title: item.title, project: project.name })],
        quote: body.length > 600 ? `${body.slice(0, 600)}…` : body,
        cta:
          item.kind === "request"
            ? { label: t("email.viewRequest"), url: requestUrl(l, item.id) }
            : { label: t("email.viewTask"), url: taskUrl(l, item.id) },
      }),
    (l, t) =>
      itemCard(l, t, context, project, item, {
        emoji: internal ? "🔒" : "💬",
        kicker: t(kicker),
        accent: internal ? "#78716c" : "#8b5cf6",
        chips: [
          { text: t(item.kind === "request" ? "telegram.request" : "telegram.task"), tone: "info" },
          ...files(l, t, fileCount),
        ],
        facts: [person(t, "sender", actor.name), now(l, t)],
        section: body ? { icon: "💬", label: t("telegram.message"), text: body } : undefined,
      }),
    // The team chat keeps its old feed: client messages only. Internal notes never reach the client's group.
    { team: !fromTeam && !internal, group: internal ? undefined : project },
  );
}

/* ------------------------- brand services ------------------------- */

async function adminRecipients(): Promise<Recipient[]> {
  return db
    .select(recipientCols)
    .from(schema.user)
    .where(and(eq(schema.user.role, "admin"), eq(schema.user.active, true)));
}

const brandUrl = (l: Locale, id: string) => siteUrl(`/${l}/portal/admin/brands/${id}`);

function brandCard(
  l: Locale,
  t: T,
  brand: Pick<Brand, "id" | "name">,
  title: string,
  rest: Pick<TelegramCard, "emoji" | "kicker" | "accent" | "chips" | "facts"> & { extra?: TelegramCard["buttons"] },
): TelegramCard {
  const url = brandUrl(l, brand.id);
  const { extra, ...card } = rest;
  return {
    locale: l,
    context: [brand.name],
    title,
    url,
    buttons: [{ text: `🔗 ${t("telegram.openBrand")}`, url }, ...(extra ?? [])],
    labels: { more: t("telegram.more"), less: t("telegram.less"), copy: t("telegram.copy"), copied: t("telegram.copied") },
    ...card,
  };
}

/** `daysLeft` is 30, 7, 1 or 0 (expires today); below 0 it has already expired. */
export async function notifyServiceExpiry(brand: Pick<Brand, "id" | "name">, s: BrandService, daysLeft: number) {
  const when = (l: Locale, t: T) =>
    daysLeft < 0 ? t("service.expired") : daysLeft === 0 ? t("service.expiresToday") : t("service.daysLeft", { n: fmtNum(daysLeft, l) });
  const subject = (t: T) => t("email.serviceSubject", { title: s.title, brand: brand.name });
  await deliver(
    await adminRecipients(),
    "billing",
    (r, l, t) =>
      sendEmail(r.email, subject(t), {
        locale: l,
        heading: `${s.title} · ${brand.name}`,
        paragraphs: [
          t("email.serviceBody", {
            title: s.title,
            brand: brand.name,
            date: fmtDate(s.expiresAt, l),
            when: when(l, t),
            provider: s.provider ?? "—",
          }),
        ],
        cta: { label: t("email.viewBrand"), url: brandUrl(l, brand.id) },
      }),
    (l, t) =>
      brandCard(l, t, brand, s.title, {
        emoji: daysLeft <= 0 ? "⛔️" : "⏳",
        kicker: t("telegram.serviceExpiry"),
        accent: daysLeft <= 1 ? "#dc2626" : "#d97706",
        chips: [{ text: when(l, t), tone: daysLeft <= 1 ? "danger" : "warn" }, { text: t(`service.kind.${s.kind}`) }],
        facts: [
          { icon: "📅", label: t("service.expiresAt"), value: fmtDate(s.expiresAt, l) },
          ...(s.provider ? [{ icon: "🏢", label: t("service.provider"), value: s.provider }] : []),
        ],
        extra: s.url ? [{ text: `🌐 ${s.provider ?? t("service.openProvider")}`, url: s.url }] : [],
      }),
    { team: true },
  );
}

export async function notifyLowBalance(brand: Pick<Brand, "id" | "name">, w: BrandWallet, name: string, site: string) {
  const amount = (l: Locale, n: number | null) => fmtMoney(n ?? 0, l);
  const title = w.label ? `${name} · ${w.label}` : name;
  await deliver(
    await adminRecipients(),
    "billing",
    (r, l, t) =>
      sendEmail(r.email, t("email.walletSubject", { service: title, brand: brand.name }), {
        locale: l,
        heading: `${title} · ${brand.name}`,
        paragraphs: [
          t("email.walletBody", {
            service: title,
            brand: brand.name,
            balance: amount(l, w.balance),
            min: amount(l, effectiveMin(w)),
          }),
        ],
        cta: { label: t("email.viewBrand"), url: brandUrl(l, brand.id) },
      }),
    (l, t) =>
      brandCard(l, t, brand, title, {
        emoji: "🪫",
        kicker: t("telegram.lowBalance"),
        accent: "#dc2626",
        chips: [{ text: t("wallet.low"), tone: "danger" }],
        facts: [
          { icon: "💰", label: t("wallet.balance"), value: amount(l, w.balance) },
          { icon: "📉", label: t("wallet.min"), value: amount(l, effectiveMin(w)) },
        ],
        extra: [{ text: `💳 ${t("wallet.topUp")}`, url: site }],
      }),
    { team: true },
  );
}

/* --------------------------- MagnetFood alerts --------------------------- */

export type MagnetAlert = {
  level: "danger" | "warn" | "success";
  title: string;
  /** Null: about the platform, or several restaurants at once. */
  restaurant: string | null;
  facts: { label: string; value: string }[];
  text: string | null;
  /** In MagnetFood's back office. */
  url: string;
};

const MAGNET_LEVEL = {
  danger: { emoji: "🚨", accent: "#dc2626" },
  warn: { emoji: "🔔", accent: "#d97706" },
  success: { emoji: "✅", accent: "#15803d" },
} as const;

/** Each messenger chat an alert goes to: the team's, and those of admins who linked their own. */
function magnetChats(admins: Recipient[]) {
  const chats = new Map<string, { locale: Locale; send: (c: TelegramCard) => Promise<void> }>();
  const add = (app: "telegram" | "bale", chat: string | null, locale: Locale) => {
    if (!chat || chats.has(`${app}:${chat}`)) return;
    const post = app === "telegram" ? sendTelegramCard : sendBaleCard;
    chats.set(`${app}:${chat}`, { locale, send: (c) => post(c, chat, { throwErrors: true }) });
  };
  if (process.env.TELEGRAM_BOT_TOKEN) {
    add("telegram", teamChatId(), "fa");
    for (const r of admins) add("telegram", r.telegramChatId, r.locale as Locale);
  }
  if (baleConfigured()) {
    add("bale", baleTeamChatId(), "fa");
    for (const r of admins) add("bale", r.baleChatId, r.locale as Locale);
  }
  return [...chats.values()];
}

/** How many chats an alert would go to now. */
export async function magnetChatCount() {
  return magnetChats(await adminRecipients()).length;
}

const ATTEMPTS = 2;
/** Both attempts together stay under the 30 seconds MagnetFood waits (KarensaPortal::alert). */
const ATTEMPT_MS = 10_000;

async function attempt(send: () => Promise<void>) {
  for (let n = 1; ; n++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        send(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("no answer in time")), ATTEMPT_MS);
        }),
      ]);
      return true;
    } catch (err) {
      console.error(`[magnet] alert, attempt ${n}:`, err);
      if (n >= ATTEMPTS) return false;
      await new Promise((r) => setTimeout(r, 1000));
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * MagnetFood's back-office alerts (integrations/magnet-alerts.ts), written in
 * Persian over there. To messengers and devices only: too frequent for email.
 * Waits for the messengers and says how many chats took it, so the sender can
 * try again when none did. When only some did it is not sent again: the others
 * would get it twice.
 */
export async function magnetAlert(a: MagnetAlert) {
  const admins = await adminRecipients();
  const card = (l: Locale): TelegramCard => {
    const t = tr(l);
    return {
      locale: l,
      ...MAGNET_LEVEL[a.level],
      kicker: t(`telegram.magnet.${a.level}`),
      context: [t("telegram.magnet.name"), ...(a.restaurant ? [a.restaurant] : [])],
      title: a.title,
      chips: [],
      facts: a.facts.map((f) => ({ icon: "▫️", ...f })),
      ...(a.text ? { section: { icon: "📋", label: t("telegram.description"), text: a.text } } : {}),
      url: a.url,
      buttons: [{ text: `🔗 ${t("telegram.magnet.open")}`, url: a.url }],
      labels: { more: t("telegram.more"), less: t("telegram.less"), copy: t("telegram.copy"), copied: t("telegram.copied") },
    };
  };

  const chats = magnetChats(admins);
  const results = await Promise.all(chats.map((c) => attempt(() => c.send(card(c.locale)))));
  const reached = results.filter(Boolean).length;

  // Extra, and only once the message is known to have arrived: a repeated one would ring them again.
  if (reached > 0) {
    const pushes = async () => {
      const devices = await subscriptionsOf(admins.map((r) => r.id));
      await Promise.all(admins.map((r) => sendPush(devices.get(r.id) ?? [], cardToPush(card(r.locale as Locale)))));
    };
    void pushes().catch((err) => console.error("[magnet] push:", err));
  }
  return { chats: chats.length, reached };
}
