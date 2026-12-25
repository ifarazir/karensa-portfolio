import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "./db";
import { siteUrl } from "./email";
import { TelegramError, telegramApi } from "./telegram";
import { botUsername, ensureWebhook, reply, tr } from "./telegram-link";
import type { Locale } from "./access";

/**
 * Linking a project to a Telegram group shared with the client:
 * 1. The project page asks for a link: t.me/<bot>?startgroup=<token>.
 * 2. Telegram lets the person pick a group, adds the bot to it and posts
 *    "/start <token>" there; the webhook stores the group on the project.
 * 3. notify.ts then also posts the project's client-visible cards there.
 * The bot being removed from the group, or the group becoming a supergroup
 * (which changes its id), is tracked from the webhook and from failed posts.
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
      // Kept apart from telegramGroupLocale so a group that is still linked keeps its language.
      telegramGroupLinkLocale: locale,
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
    .set({ ...CLEARED, telegramGroupLinkToken: null, telegramGroupLinkExpiresAt: null, telegramGroupLinkLocale: null })
    .where(eq(schema.project.id, projectId));
  if (p?.chatId) await sayUnlinked(p.chatId, p.locale, p.name);
}

/** Tells a group the project's notifications stop here. Never fails: the bot may already be out of the group. */
export async function sayUnlinked(chatId: string, locale: Locale | null, project: string) {
  await reply(chatId, tr(locale ?? "fa")("groupUnlinked", { project })).catch(() => {});
}

/* ------------------------------ posting ------------------------------ */

export type GroupSendResult = "sent" | "queued" | "failed" | "unlinked";

/** The bot was removed from the group or may no longer post in it. */
function lostAccess(err: TelegramError) {
  return err.code === 403 || /not enough rights|chat not found|CHAT_WRITE_FORBIDDEN|have no rights/i.test(err.message);
}

async function moveGroup(from: string, to: string) {
  await db.update(schema.project).set({ telegramGroupChatId: to }).where(eq(schema.project.telegramGroupChatId, from));
}

/**
 * Posts to a project group with `send`, and acts on what Telegram answers:
 * follows a group that became a supergroup, tries once more after a rate
 * limit (in the background, so the caller isn't held up), and unlinks every
 * project from a group the bot can no longer post to.
 */
export async function sendToGroup(
  chatId: string,
  send: (chatId: string) => Promise<unknown>,
  retried = false,
): Promise<GroupSendResult> {
  try {
    await send(chatId);
    return "sent";
  } catch (err) {
    if (!(err instanceof TelegramError)) {
      console.error("[portal] telegram group send failed:", err);
      return "failed";
    }
    if (err.migrateTo && !retried) {
      const next = String(err.migrateTo);
      await moveGroup(chatId, next);
      return sendToGroup(next, send, true);
    }
    if (err.retryAfter && !retried) {
      setTimeout(
        () => sendToGroup(chatId, send, true).catch((e) => console.error("[portal] telegram group retry failed:", e)),
        (err.retryAfter + 1) * 1000,
      );
      return "queued";
    }
    if (lostAccess(err)) {
      console.warn("[portal] bot lost access to telegram group, unlinking:", err.message);
      await db.update(schema.project).set(CLEARED).where(eq(schema.project.telegramGroupChatId, chatId));
      return "unlinked";
    }
    console.error("[portal] telegram group send failed:", err);
    return "failed";
  }
}

/* ----------------------------- webhook ----------------------------- */

export type GroupMessage = {
  chat: { id: number; type: string; title?: string };
  from?: { language_code?: string };
  text?: string;
  migrate_to_chat_id?: number;
  migrate_from_chat_id?: number;
};

export type ChatMemberUpdate = {
  chat: { id: number; type: string };
  new_chat_member: { status: string; can_send_messages?: boolean };
};

export function isGroupChat(type: string) {
  return type === "group" || type === "supergroup";
}

/** "/start <token>" from the startgroup link; anything else in a group is ignored. */
export async function handleGroupMessage(msg: GroupMessage) {
  const chatId = String(msg.chat.id);

  // A group that becomes a supergroup gets a new id; follow it. The old group
  // announces the new id and the new supergroup the old one, so either works.
  if (msg.migrate_to_chat_id) {
    await moveGroup(chatId, String(msg.migrate_to_chat_id));
    return;
  }
  if (msg.migrate_from_chat_id) {
    await moveGroup(String(msg.migrate_from_chat_id), chatId);
    return;
  }

  const start = /^\/start(?:@\w+)?\s+([\w-]{8,64})$/.exec(msg.text?.trim() ?? "");
  if (!start) return;

  const [project] = await db
    .select({ id: schema.project.id, name: schema.project.name, locale: schema.project.telegramGroupLinkLocale })
    .from(schema.project)
    .where(
      and(
        eq(schema.project.telegramGroupLinkToken, start[1]),
        gt(schema.project.telegramGroupLinkExpiresAt, new Date()),
      ),
    );
  if (!project) {
    // Without a valid token the only hint of the group's language is the sender's.
    await reply(chatId, tr(msg.from?.language_code?.startsWith("en") ? "en" : "fa")("groupLinkExpired"));
    return;
  }

  const l: Locale = project.locale ?? "fa";
  await db
    .update(schema.project)
    .set({
      telegramGroupChatId: chatId,
      telegramGroupTitle: msg.chat.title?.slice(0, 200) ?? null,
      telegramGroupLocale: l,
      telegramGroupLinkedAt: new Date(),
      telegramGroupLinkToken: null,
      telegramGroupLinkExpiresAt: null,
      telegramGroupLinkLocale: null,
    })
    .where(eq(schema.project.id, project.id));
  await reply(chatId, tr(l)("groupLinked", { project: project.name }), {
    text: tr(l)("openProject"),
    url: siteUrl(`/${l}/portal/projects/${project.id}`),
  });
}

/** The bot left, was removed or may no longer post: the group can't be posted to any more. */
export async function handleMyChatMember(update: ChatMemberUpdate) {
  if (!isGroupChat(update.chat.type)) return;
  const { status, can_send_messages } = update.new_chat_member;
  const muted = status === "restricted" && can_send_messages === false;
  if (status !== "left" && status !== "kicked" && !muted) return;
  const chatId = String(update.chat.id);

  // A basic group upgraded to a supergroup can look like the bot left it. Ask
  // Telegram: a migrated group answers with its new id, and the link follows.
  if (status === "left" && update.chat.type === "group") {
    try {
      await telegramApi("sendChatAction", { chat_id: chatId, action: "typing" });
    } catch (err) {
      if (err instanceof TelegramError && err.migrateTo) {
        await moveGroup(chatId, String(err.migrateTo));
        return;
      }
    }
  }
  await db.update(schema.project).set(CLEARED).where(eq(schema.project.telegramGroupChatId, chatId));
}
