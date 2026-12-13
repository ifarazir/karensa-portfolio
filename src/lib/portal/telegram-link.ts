import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, ne } from "drizzle-orm";
import { createTranslator } from "next-intl";
import { db, schema } from "./db";
import { escapeHtml, siteUrl } from "./email";
import { inlineButton, isPublicHttps, sendWithFallback, telegramApi, type InlineButton, type LinkButton } from "./telegram";
import fa from "../../../messages/portal/fa.json";
import en from "../../../messages/portal/en.json";
import type { Locale } from "./access";

/**
 * Linking a portal user to their private chat with the bot:
 * 1. The account page asks for a link: a one-time token in t.me/<bot>?start=<token>.
 * 2. The user taps Start; Telegram posts "/start <token>" to our webhook.
 * 3. The webhook stores the chat id on the user; notify.ts sends there from then on.
 */

const TOKEN_TTL_MS = 15 * 60 * 1000;

export function tr(locale: Locale) {
  return createTranslator({ locale, messages: { portal: locale === "en" ? en : fa }, namespace: "portal.telegramBot" });
}

export function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

/** Secret Telegram echoes in X-Telegram-Bot-Api-Secret-Token; derived so no extra env var is needed. */
export function webhookSecret() {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(`telegram-webhook:${process.env.TELEGRAM_BOT_TOKEN ?? ""}`)
    .digest("hex");
}

export function validWebhookSecret(header: string | null) {
  if (!header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(webhookSecret());
  return a.length === b.length && timingSafeEqual(a, b);
}

let username: string | null = null;
export async function botUsername() {
  if (!username) {
    const me = await telegramApi<{ username: string }>("getMe");
    username = me.username;
  }
  return username;
}

const WEBHOOK_RECHECK_MS = 60 * 60 * 1000;
let webhookCheckedAt = 0;
/**
 * Points the bot's webhook at this deployment. Checked at most once an hour
 * rather than once per process, so a webhook changed elsewhere is put back.
 * Skipped unless the site URL is public HTTPS, so a local dev server never
 * takes the webhook away from production.
 */
export async function ensureWebhook() {
  if (Date.now() - webhookCheckedAt < WEBHOOK_RECHECK_MS) return;
  const url = siteUrl("/api/telegram/webhook");
  const { protocol, hostname } = new URL(url);
  if (protocol !== "https:" || hostname === "localhost" || !hostname.includes(".")) return;
  // callback_query carries the approve / deny buttons of "sign in with Telegram";
  // my_chat_member tells us the bot was removed from a project's group.
  const needed = ["message", "callback_query", "my_chat_member"];
  const info = await telegramApi<{ url: string; allowed_updates?: string[] }>("getWebhookInfo");
  // Added to what is already subscribed, so updates another feature asked for are kept.
  const current = info.url === url ? (info.allowed_updates ?? []) : [];
  const updates = [...new Set([...current, ...needed])];
  if (info.url !== url || updates.length !== current.length) {
    await telegramApi("setWebhook", {
      url,
      secret_token: webhookSecret(),
      allowed_updates: updates,
      drop_pending_updates: info.url !== url,
    });
  }
  for (const l of ["fa", "en"] as const) {
    const t = tr(l);
    await telegramApi("setMyCommands", {
      commands: [
        { command: "start", description: t("cmdStart") },
        { command: "stop", description: t("cmdStop") },
      ],
      ...(l === "en" ? {} : { language_code: l }),
    });
  }
  webhookCheckedAt = Date.now();
}

/** A fresh one-time link for `userId`; replaces any earlier one. */
export async function createLink(userId: string) {
  await ensureWebhook();
  const token = randomBytes(24).toString("base64url");
  await db
    .update(schema.user)
    .set({ telegramLinkToken: token, telegramLinkExpiresAt: new Date(Date.now() + TOKEN_TTL_MS) })
    .where(eq(schema.user.id, userId));
  return { url: `https://t.me/${await botUsername()}?start=${token}`, minutes: TOKEN_TTL_MS / 60000 };
}

export async function unlink(userId: string) {
  const [u] = await db
    .select({ chatId: schema.user.telegramChatId, locale: schema.user.locale })
    .from(schema.user)
    .where(eq(schema.user.id, userId));
  await db
    .update(schema.user)
    .set({ telegramChatId: null, telegramUsername: null, telegramLinkedAt: null, telegramLinkToken: null })
    .where(eq(schema.user.id, userId));
  if (u?.chatId) await reply(u.chatId, tr(u.locale as Locale)("unlinked")).catch(() => {});
}

/* ----------------------------- webhook ----------------------------- */

type Update = {
  message?: {
    chat: { id: number; type: string };
    from?: { username?: string; language_code?: string };
    text?: string;
  };
};

function accountUrl(l: Locale) {
  return siteUrl(`/${l}/portal/account`);
}

/** Plain text (escaped here) with an optional button; portal links open as the Mini App. */
export async function reply(chatId: string, text: string, button?: LinkButton) {
  const send = (b?: InlineButton) =>
    telegramApi("sendMessage", {
      chat_id: chatId,
      text: escapeHtml(text),
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(b ? { reply_markup: { inline_keyboard: [[b]] } } : {}),
    });
  if (!button || !isPublicHttps(button.url)) return void (await send());
  const rich = inlineButton(button, "telegram", chatId);
  await sendWithFallback({ inline_keyboard: [[rich]] }, { inline_keyboard: [[button]] }, (k) => send(k?.inline_keyboard[0][0]));
}

export async function handleUpdate(update: Update) {
  const msg = update.message;
  if (!msg?.text || msg.chat.type !== "private") return;
  const chatId = String(msg.chat.id);
  const text = msg.text.trim();

  const [linked] = await db
    .select({ id: schema.user.id, name: schema.user.name, locale: schema.user.locale })
    .from(schema.user)
    .where(eq(schema.user.telegramChatId, chatId));
  // Before linking we only know Telegram's language setting.
  const guess: Locale = msg.from?.language_code?.startsWith("en") ? "en" : "fa";
  const l = (linked?.locale as Locale | undefined) ?? guess;
  const t = tr(l);

  const start = /^\/start(?:@\w+)?(?:\s+([\w-]{8,64}))?$/.exec(text);
  if (start?.[1]) {
    const [user] = await db
      .select({ id: schema.user.id, name: schema.user.name, locale: schema.user.locale })
      .from(schema.user)
      .where(
        and(
          eq(schema.user.telegramLinkToken, start[1]),
          gt(schema.user.telegramLinkExpiresAt, new Date()),
          eq(schema.user.active, true),
        ),
      );
    if (!user) {
      await reply(chatId, t("linkExpired"), { text: t("openAccount"), url: accountUrl(l) });
      return;
    }
    // One chat belongs to one portal user.
    await db
      .update(schema.user)
      .set({ telegramChatId: null, telegramUsername: null, telegramLinkedAt: null })
      .where(and(eq(schema.user.telegramChatId, chatId), ne(schema.user.id, user.id)));
    await db
      .update(schema.user)
      .set({
        telegramChatId: chatId,
        telegramUsername: msg.from?.username ?? null,
        telegramLinkedAt: new Date(),
        telegramLinkToken: null,
        telegramLinkExpiresAt: null,
      })
      .where(eq(schema.user.id, user.id));
    const ul = user.locale as Locale;
    await reply(chatId, tr(ul)("linked", { name: user.name }), {
      text: tr(ul)("openPortal"),
      url: siteUrl(`/${ul}/portal`),
    });
    return;
  }

  if (/^\/(stop|disconnect)(?:@\w+)?$/.test(text)) {
    if (linked) {
      await unlink(linked.id);
    } else {
      await reply(chatId, t("notLinked"), { text: t("openAccount"), url: accountUrl(l) });
    }
    return;
  }

  if (linked) {
    await reply(chatId, t("alreadyLinked", { name: linked.name }), {
      text: t("openPortal"),
      url: siteUrl(`/${l}/portal`),
    });
  } else {
    await reply(chatId, t("howToLink"), { text: t("openAccount"), url: accountUrl(l) });
  }
}
