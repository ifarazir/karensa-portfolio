import "server-only";
import { createECDH, createHmac } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { sendNotification } from "web-push";
import { db, schema } from "./db";
import type { PushSubscription } from "./db/schema";
import { siteUrl } from "./email";
import type { TelegramCard } from "./telegram";

/**
 * Web push to every browser a user turned it on in (account page). Keys come
 * from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when set, otherwise they are
 * derived from BETTER_AUTH_SECRET, so they stay the same across restarts
 * without another setting. Changing that secret means devices subscribe again.
 */

let keys: { publicKey: string; privateKey: string } | null = null;

export function vapidKeys() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return keys;
  }
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  const privateKey = createHmac("sha256", secret).update("web-push-vapid").digest();
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(privateKey);
  keys = { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: privateKey.toString("base64url") };
  return keys;
}

/** Contact for push services: the site when it is public HTTPS (Apple refuses localhost). */
function subject() {
  const url = siteUrl();
  return url.startsWith("https://") ? url : "mailto:push@example.com";
}

export type PushPayload = {
  title: string;
  body: string;
  /** Opened on click. */
  url: string;
  /** Notifications with the same tag replace each other (one per request or task). */
  tag?: string;
  lang: "fa" | "en";
  dir: "rtl" | "ltr";
};

/** A short notification from the same card Telegram gets. */
export function cardToPush(card: TelegramCard): PushPayload {
  const ref = card.reference ? ` · ${card.reference}` : "";
  const who = card.facts.find((f) => f.icon === "👤");
  const lines = [
    `${card.title}${ref}`,
    [card.context.join(" › "), who?.value].filter(Boolean).join(" · "),
  ];
  const excerpt = card.section?.text.replace(/\s+/g, " ").trim();
  if (excerpt) lines.push(excerpt.length > 140 ? `${excerpt.slice(0, 140)}…` : excerpt);
  return {
    title: `${card.emoji} ${card.kicker}`,
    body: lines.filter(Boolean).join("\n"),
    url: card.url,
    tag: card.url,
    lang: card.locale,
    dir: card.locale === "fa" ? "rtl" : "ltr",
  };
}

/**
 * Sends to each subscription. Ones the push service reports gone (404/410:
 * the user blocked notifications or cleared the browser) are deleted.
 */
export async function sendPush(subs: PushSubscription[], payload: PushPayload) {
  const vapid = vapidKeys();
  if (!vapid || !subs.length) return 0;
  const gone: string[] = [];
  const ok: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          {
            vapidDetails: { subject: subject(), publicKey: vapid.publicKey, privateKey: vapid.privateKey },
            TTL: 60 * 60 * 24,
            urgency: "normal",
          },
        );
        ok.push(s.id);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error("[portal] web push failed:", status ?? err);
      }
    }),
  );
  if (gone.length) await db.delete(schema.pushSubscription).where(inArray(schema.pushSubscription.id, gone));
  if (ok.length) {
    await db
      .update(schema.pushSubscription)
      .set({ lastSuccessAt: new Date() })
      .where(inArray(schema.pushSubscription.id, ok));
  }
  return ok.length;
}

/** Every user's devices, grouped by user id. */
export async function subscriptionsOf(userIds: string[]) {
  const map = new Map<string, PushSubscription[]>();
  if (!userIds.length) return map;
  const rows = await db
    .select()
    .from(schema.pushSubscription)
    .where(inArray(schema.pushSubscription.userId, userIds));
  for (const r of rows) map.set(r.userId, [...(map.get(r.userId) ?? []), r]);
  return map;
}

/** "Chrome · Android" from a user agent string. */
export function deviceLabel(ua: string) {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS/.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS/.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Browser";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Windows/.test(ua)
            ? "Windows"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  return os ? `${browser} · ${os}` : browser;
}

/** What PushSubscription.toJSON() gives in the browser. */
const subscriptionSchema = z.object({
  endpoint: z
    .string()
    .max(2048)
    .refine((u) => u.startsWith("https://"), "https only"),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{40,200}={0,2}$/),
    auth: z.string().regex(/^[\w-]{8,64}={0,2}$/),
  }),
});

export function parseSubscription(value: unknown) {
  const r = subscriptionSchema.safeParse(value);
  return r.success ? r.data : null;
}

/**
 * Stores this browser's subscription for `userId`. An endpoint belongs to one
 * browser profile, so when someone else signs in there it moves to them.
 */
export async function saveSubscription(
  userId: string,
  sub: NonNullable<ReturnType<typeof parseSubscription>>,
  userAgent: string,
) {
  const values = { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, label: deviceLabel(userAgent) };
  const [row] = await db
    .insert(schema.pushSubscription)
    .values({ endpoint: sub.endpoint, ...values })
    .onConflictDoUpdate({ target: schema.pushSubscription.endpoint, set: values })
    .returning({ id: schema.pushSubscription.id });
  return row.id;
}

/** The service worker got a new endpoint for a device this user already had. */
export async function rotateSubscription(
  userId: string,
  oldEndpoint: string,
  sub: NonNullable<ReturnType<typeof parseSubscription>>,
) {
  const rows = await db
    .update(schema.pushSubscription)
    .set({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .where(and(eq(schema.pushSubscription.endpoint, oldEndpoint), eq(schema.pushSubscription.userId, userId)))
    .returning({ id: schema.pushSubscription.id });
  return rows.length > 0;
}
