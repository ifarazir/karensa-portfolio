import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "./db";
import type { Locale } from "./access";
import { deviceLabel } from "./push";
import { telegramApi, type Messenger } from "./telegram";
import { botUsername, ensureWebhook, reply, tr } from "./telegram-link";
import { siteUrl } from "./email";

/**
 * Sign in with Telegram, for people who already linked their Telegram from
 * the account page (the portal is invite-only, so it never creates users):
 * 1. The login page starts a request: a deep link token for the bot, a code
 *    to show, and a secret that stays in that browser.
 * 2. The bot finds the portal user linked to the chat and asks them to
 *    confirm, showing the same code and the device that asked.
 * 3. On "approve", the page's poll sees it and trades the secret for a
 *    session (the telegram-login plugin in auth.ts).
 * Confirming in Telegram matters: without it, anyone could send a victim a
 * link to their own login request and get signed in as the victim.
 */

const TTL_MS = 5 * 60 * 1000;

export type LoginStatus = "pending" | "waiting" | "approved" | "denied" | "unknown" | "expired" | "used";

const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

export function formatCode(code: string, locale: Locale) {
  return locale === "fa" ? code.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : code;
}

/* A small per-IP brake on starting requests. */
const starts = new Map<string, number[]>();
function allowed(ip: string) {
  const now = Date.now();
  const recent = (starts.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 10) return false;
  recent.push(now);
  starts.set(ip, recent);
  return true;
}

export async function startLogin(opts: { locale: Locale; userAgent: string; ip: string }) {
  if (!allowed(opts.ip)) return null;
  await ensureWebhook();
  // Old requests are useless after they expire.
  await db.delete(schema.telegramLogin).where(lt(schema.telegramLogin.expiresAt, new Date(Date.now() - 60 * 60 * 1000)));
  const token = `login_${randomBytes(24).toString("base64url")}`;
  const secret = randomBytes(32).toString("base64url");
  const code = String(randomInt(1000, 10000));
  const expiresAt = new Date(Date.now() + TTL_MS);
  await db.insert(schema.telegramLogin).values({
    token,
    secretHash: hash(secret),
    code,
    device: deviceLabel(opts.userAgent),
    locale: opts.locale,
    expiresAt,
  });
  return {
    url: `https://t.me/${await botUsername()}?start=${token}`,
    code: formatCode(code, opts.locale),
    secret,
    expiresAt: expiresAt.getTime(),
  };
}

export async function loginStatus(secret: string): Promise<LoginStatus> {
  const [row] = await db
    .select({ status: schema.telegramLogin.status, expiresAt: schema.telegramLogin.expiresAt })
    .from(schema.telegramLogin)
    .where(eq(schema.telegramLogin.secretHash, hash(secret)));
  if (!row) return "expired";
  if (row.status !== "used" && row.expiresAt < new Date()) return "expired";
  return row.status as LoginStatus;
}

/** Marks an approved request used and returns its user, once. */
export async function consumeLogin(secret: string) {
  const [row] = await db
    .update(schema.telegramLogin)
    .set({ status: "used" })
    .where(
      and(
        eq(schema.telegramLogin.secretHash, hash(secret)),
        eq(schema.telegramLogin.status, "approved"),
        gt(schema.telegramLogin.expiresAt, new Date()),
      ),
    )
    .returning({ userId: schema.telegramLogin.userId });
  return row?.userId ?? null;
}

/* ----------------------------- mini app ----------------------------- */

/**
 * Checks the Mini App launch data (Telegram.WebApp.initData, or Bale.WebApp.initData,
 * which Bale signs the same way with its own bot token) as
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * describes, and returns the messenger's user id. Launch data older than a day is refused.
 */
export function verifyInitData(initData: string, messenger: Messenger = "telegram", maxAgeSeconds = 24 * 60 * 60) {
  const token = messenger === "bale" ? process.env.BALE_BOT_TOKEN : process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !initData || initData.length > 8192) return null;
  const params = new URLSearchParams(initData);
  const given = params.get("hash")?.toLowerCase();
  if (!given || !/^[0-9a-f]{64}$/.test(given)) return null;
  params.delete("hash");
  const check = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  if (!timingSafeEqual(expected, Buffer.from(given, "hex"))) return null;
  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSeconds) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "") as { id?: number };
    return typeof user.id === "number" ? String(user.id) : null;
  } catch {
    return null;
  }
}

/**
 * The portal user linked to the messenger account that opened the Mini App.
 * A private chat's id is the user's id, so it matches the stored chat id.
 */
export async function miniAppUserId(initData: string, messenger: Messenger = "telegram") {
  const messengerId = verifyInitData(initData, messenger);
  if (!messengerId) return { error: "invalid" as const };
  const chatColumn = messenger === "bale" ? schema.user.baleChatId : schema.user.telegramChatId;
  const [u] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(and(eq(chatColumn, messengerId), eq(schema.user.active, true)));
  return u ? { userId: u.id } : { error: "not_linked" as const };
}

/* ----------------------------- bot side ----------------------------- */

export function isLoginStart(text: string) {
  return /^\/start(?:@\w+)?\s+login_[\w-]{16,64}$/.test(text.trim());
}

/** "/start login_…" from a private chat. */
export async function handleLoginStart(chatId: string, text: string, guess: Locale) {
  const token = text.trim().split(/\s+/)[1];
  const [user] = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, locale: schema.user.locale })
    .from(schema.user)
    .where(and(eq(schema.user.telegramChatId, chatId), eq(schema.user.active, true)));
  const l = (user?.locale as Locale | undefined) ?? guess;
  const t = tr(l);

  // Claim the request; a token works once.
  const [row] = await db
    .update(schema.telegramLogin)
    .set(user ? { status: "waiting", userId: user.id, chatId } : { status: "unknown", chatId })
    .where(
      and(
        eq(schema.telegramLogin.token, token),
        eq(schema.telegramLogin.status, "pending"),
        gt(schema.telegramLogin.expiresAt, new Date()),
      ),
    )
    .returning();
  if (!row) {
    await reply(chatId, t("loginExpired"));
    return;
  }
  if (!user) {
    await reply(chatId, t("loginNotLinked"), { text: t("openPortal"), url: siteUrl(`/${l}/portal/login`) });
    return;
  }
  await telegramApi("sendMessage", {
    chat_id: chatId,
    text: t("loginConfirm", { name: user.name, email: user.email, device: row.device, code: formatCode(row.code, l) }),
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: [
        [
          { text: t("loginApprove"), callback_data: `tgl:a:${row.id}` },
          { text: t("loginDeny"), callback_data: `tgl:d:${row.id}` },
        ],
      ],
    },
  });
}

type CallbackQuery = {
  id: string;
  from: { id: number };
  data?: string;
  message?: { message_id: number; chat: { id: number; type: string } };
};

export async function handleLoginCallback(cb: CallbackQuery) {
  const m = /^tgl:([ad]):([0-9a-f-]{36})$/.exec(cb.data ?? "");
  if (!m || !cb.message || cb.message.chat.type !== "private") {
    await telegramApi("answerCallbackQuery", { callback_query_id: cb.id }).catch(() => {});
    return;
  }
  const chatId = String(cb.message.chat.id);
  const [user] = await db
    .select({ id: schema.user.id, locale: schema.user.locale })
    .from(schema.user)
    .where(and(eq(schema.user.telegramChatId, chatId), eq(schema.user.active, true)));
  const t = tr((user?.locale as Locale | undefined) ?? "fa");
  const approve = m[1] === "a";

  const [row] = user
    ? await db
        .update(schema.telegramLogin)
        .set({ status: approve ? "approved" : "denied" })
        .where(
          and(
            eq(schema.telegramLogin.id, m[2]),
            eq(schema.telegramLogin.status, "waiting"),
            eq(schema.telegramLogin.chatId, chatId),
            eq(schema.telegramLogin.userId, user.id),
            gt(schema.telegramLogin.expiresAt, new Date()),
          ),
        )
        .returning({ id: schema.telegramLogin.id })
    : [];

  const text = !row ? t("loginExpired") : approve ? t("loginApproved") : t("loginDenied");
  await Promise.all([
    telegramApi("answerCallbackQuery", { callback_query_id: cb.id, text: row && approve ? t("loginApprovedShort") : undefined }),
    // Replace the question so the buttons can't be pressed again.
    telegramApi("editMessageText", { chat_id: chatId, message_id: cb.message.message_id, text }),
  ]).catch((err) => console.error("[portal] telegram login answer failed:", err));
}
