import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, ne } from "drizzle-orm";
import { createTranslator } from "next-intl";
import { db, schema } from "./db";
import { siteUrl } from "./email";
import { baleApi } from "./bale";
import { inlineButton, isPublicHttps, sendWithFallback, type InlineButton, type LinkButton } from "./telegram";
import fa from "../../../messages/portal/fa.json";
import en from "../../../messages/portal/en.json";
import type { Locale } from "./access";

/**
 * Linking a portal user to their private chat with the Bale bot, as
 * telegram-link.ts does for Telegram:
 * 1. The account page asks for a link: a one-time token in ble.ir/<bot>?start=<token>.
 * 2. Bale opens the bot and posts "/start <token>" to our webhook.
 * 3. The webhook stores the chat id on the user; notify.ts sends there from then on.
 *
 * Bale's setWebhook takes only a URL (no secret header), so the secret is the
 * last segment of the webhook path.
 */

const TOKEN_TTL_MS = 15 * 60 * 1000;

export function tr(locale: Locale) {
  return createTranslator({ locale, messages: { portal: locale === "en" ? en : fa }, namespace: "portal.baleBot" });
}

/** Derived so no extra env var is needed; changes when the bot token does. */
function webhookSecret() {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
    .update(`bale-webhook:${process.env.BALE_BOT_TOKEN ?? ""}`)
    .digest("hex")
    .slice(0, 40);
}

export function validWebhookSecret(value: string) {
  const a = Buffer.from(value);
  const b = Buffer.from(webhookSecret());
  return a.length === b.length && timingSafeEqual(a, b);
}

let username: string | null = null;
async function botUsername() {
  if (!username) {
    const me = await baleApi<{ username: string }>("getMe");
    username = me.username;
  }
  return username;
}

let webhookReady = false;
/**
 * Points the bot's webhook at this deployment, once per process. Skipped
 * unless the site URL is public HTTPS, so a local dev server never takes
 * the webhook away from production.
 */
export async function ensureWebhook() {
  if (webhookReady) return;
  const url = siteUrl(`/api/bale/webhook/${webhookSecret()}`);
  const { protocol, hostname } = new URL(url);
  if (protocol !== "https:" || hostname === "localhost" || !hostname.includes(".")) return;
  const info = await baleApi<{ url: string }>("getWebhookInfo");
  if (info.url !== url) await baleApi("setWebhook", { url });
  // Bale keeps one command list for every user, so it is in the portal's default language.
  const t = tr("fa");
  await baleApi("setMyCommands", {
    commands: [
      { command: "start", description: t("cmdStart") },
      { command: "stop", description: t("cmdStop") },
    ],
  });
  webhookReady = true;
}

/** A fresh one-time link for `userId`; replaces any earlier one. */
export async function createLink(userId: string) {
  await ensureWebhook();
  // Hex: Bale doesn't document which characters a start parameter may hold.
  const token = randomBytes(16).toString("hex");
  await db
    .update(schema.user)
    .set({ baleLinkToken: token, baleLinkExpiresAt: new Date(Date.now() + TOKEN_TTL_MS) })
    .where(eq(schema.user.id, userId));
  return { url: `https://ble.ir/${await botUsername()}?start=${token}`, minutes: TOKEN_TTL_MS / 60000 };
}

export async function unlink(userId: string) {
  const [u] = await db
    .select({ chatId: schema.user.baleChatId, locale: schema.user.locale })
    .from(schema.user)
    .where(eq(schema.user.id, userId));
  await db
    .update(schema.user)
    .set({ baleChatId: null, baleUsername: null, baleLinkedAt: null, baleLinkToken: null })
    .where(eq(schema.user.id, userId));
  if (u?.chatId) await reply(u.chatId, tr(u.locale as Locale)("unlinked")).catch(() => {});
}

/* ----------------------------- webhook ----------------------------- */

export type BaleUpdate = {
  message?: {
    chat: { id: number; type: string };
    from?: { username?: string; language_code?: string };
    text?: string;
  };
};

function accountUrl(l: Locale) {
  return siteUrl(`/${l}/portal/account`);
}

/** Plain text with an optional button; portal links open as the Mini App. */
export async function reply(chatId: string, text: string, button?: LinkButton) {
  const send = (b?: InlineButton) =>
    baleApi("sendMessage", { chat_id: chatId, text, ...(b ? { reply_markup: { inline_keyboard: [[b]] } } : {}) });
  if (!button || !isPublicHttps(button.url)) return void (await send());
  const rich = inlineButton(button, "bale", chatId);
  await sendWithFallback({ inline_keyboard: [[rich]] }, { inline_keyboard: [[button]] }, (k) => send(k?.inline_keyboard[0][0]));
}

export async function handleUpdate(update: BaleUpdate) {
  const msg = update.message;
  if (!msg?.text || msg.chat.type !== "private") return;
  const chatId = String(msg.chat.id);
  const text = msg.text.trim();

  const [linked] = await db
    .select({ id: schema.user.id, name: schema.user.name, locale: schema.user.locale })
    .from(schema.user)
    .where(eq(schema.user.baleChatId, chatId));
  // Before linking we only know the app's language, when Bale sends it.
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
          eq(schema.user.baleLinkToken, start[1]),
          gt(schema.user.baleLinkExpiresAt, new Date()),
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
      .set({ baleChatId: null, baleUsername: null, baleLinkedAt: null })
      .where(and(eq(schema.user.baleChatId, chatId), ne(schema.user.id, user.id)));
    await db
      .update(schema.user)
      .set({
        baleChatId: chatId,
        baleUsername: msg.from?.username ?? null,
        baleLinkedAt: new Date(),
        baleLinkToken: null,
        baleLinkExpiresAt: null,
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
