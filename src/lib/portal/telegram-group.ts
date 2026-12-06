import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "./db";
import { siteUrl } from "./email";
import { botUsername, ensureWebhook, reply, tr } from "./telegram-link";
import type { Locale } from "./access";

/**
 * Linking a project to a Telegram group shared with the client:
 * 1. The project page asks for a link: t.me/<bot>?startgroup=<token>.
 * 2. Telegram lets the person pick a group, adds the bot to it and posts
 *    "/start <token>" there; the webhook stores the group on the project.
 * 3. notify.ts then also posts the project's client-visible cards there.
 * The bot being removed from the group, or the group becoming a supergroup
 * (which changes its id), is tracked from the webhook too.
 */

const TOKEN_TTL_MS = 15 * 60 * 1000;

const CLEARED = {
  telegramGroupChatId: null,
  telegramGroupTitle: null,
  telegramGroupLocale: null,
  telegramGroupLinkedAt: null,
};

/** A fresh one-time link that adds the bot to a group and links it to `projectId`. */
export async function createGroupLink(projectId: string, locale: Locale) {
  await ensureWebhook();
  const token = randomBytes(24).toString("base64url");
  await db
    .update(schema.project)
    .set({
      telegramGroupLinkToken: token,
      telegramGroupLinkExpiresAt: new Date(Date.now() + TOKEN_TTL_MS),
      telegramGroupLocale: locale,
    })
    .where(eq(schema.project.id, projectId));
  return { url: `https://t.me/${await botUsername()}?startgroup=${token}`, minutes: TOKEN_TTL_MS / 60000 };
}

/** Stops posting to the project's group and says so in the group. */
export async function unlinkGroup(projectId: string) {
  const [p] = await db
    .select({ name: schema.project.name, chatId: schema.project.telegramGroupChatId, locale: schema.project.telegramGroupLocale })
    .from(schema.project)
    .where(eq(schema.project.id, projectId));
  await db
    .update(schema.project)
    .set({ ...CLEARED, telegramGroupLinkToken: null, telegramGroupLinkExpiresAt: null })
    .where(eq(schema.project.id, projectId));
  if (p?.chatId) await reply(p.chatId, tr(p.locale ?? "fa")("groupUnlinked", { project: p.name })).catch(() => {});
}

/* ----------------------------- webhook ----------------------------- */

export type GroupMessage = {
  chat: { id: number; type: string; title?: string };
  text?: string;
  migrate_to_chat_id?: number;
};

export type ChatMemberUpdate = {
  chat: { id: number; type: string };
  new_chat_member: { status: string };
};

export function isGroupChat(type: string) {
  return type === "group" || type === "supergroup";
}

/** "/start <token>" from the startgroup link; anything else in a group is ignored. */
export async function handleGroupMessage(msg: GroupMessage) {
  const chatId = String(msg.chat.id);

  // A group that becomes a supergroup gets a new id; follow it.
  if (msg.migrate_to_chat_id) {
    await db
      .update(schema.project)
      .set({ telegramGroupChatId: String(msg.migrate_to_chat_id) })
      .where(eq(schema.project.telegramGroupChatId, chatId));
    return;
  }

  const start = /^\/start(?:@\w+)?\s+([\w-]{8,64})$/.exec(msg.text?.trim() ?? "");
  if (!start) return;

  const [project] = await db
    .select({ id: schema.project.id, name: schema.project.name, locale: schema.project.telegramGroupLocale })
    .from(schema.project)
    .where(
      and(
        eq(schema.project.telegramGroupLinkToken, start[1]),
        gt(schema.project.telegramGroupLinkExpiresAt, new Date()),
      ),
    );
  if (!project) {
    await reply(chatId, tr("fa")("groupLinkExpired"));
    return;
  }

  const l: Locale = project.locale ?? "fa";
  await db
    .update(schema.project)
    .set({
      telegramGroupChatId: chatId,
      telegramGroupTitle: msg.chat.title?.slice(0, 200) ?? null,
      telegramGroupLinkedAt: new Date(),
      telegramGroupLinkToken: null,
      telegramGroupLinkExpiresAt: null,
    })
    .where(eq(schema.project.id, project.id));
  await reply(chatId, tr(l)("groupLinked", { project: project.name }), {
    text: tr(l)("openProject"),
    url: siteUrl(`/${l}/portal/projects/${project.id}`),
  });
}

/** The bot left or was removed: the group can't be posted to any more. */
export async function handleMyChatMember(update: ChatMemberUpdate) {
  if (!isGroupChat(update.chat.type)) return;
  if (update.new_chat_member.status !== "left" && update.new_chat_member.status !== "kicked") return;
  await db
    .update(schema.project)
    .set(CLEARED)
    .where(eq(schema.project.telegramGroupChatId, String(update.chat.id)));
}
