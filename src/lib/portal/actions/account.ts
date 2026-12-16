"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, eq, sql } from "drizzle-orm";
import { getCurrentUser, requireUser } from "../access";
import { db, schema } from "../db";
import { EMAIL_TOPICS, type EmailTopic } from "../db/schema";
import { localeOf, str, UUID_RE, type FormState } from "../form";
import { parseSubscription, saveSubscription, sendPush, vapidKeys } from "../push";
import { telegramApi } from "../telegram";
import { createLink, telegramConfigured, unlink } from "../telegram-link";
import { baleApi, baleConfigured } from "../bale";
import * as baleLinks from "../bale-link";
import fa from "../../../../messages/portal/fa.json";
import en from "../../../../messages/portal/en.json";

export async function updateProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(localeOf(form));
  const name = str(form, "name", 120).replace(/\s+/g, " ");
  if (!name) return { error: "name_required" };
  const locale = form.get("notifyLocale") === "en" ? "en" : "fa";
  await db.update(schema.user).set({ name, locale, updatedAt: new Date() }).where(eq(schema.user.id, user.id));
  revalidatePath("/[locale]/portal", "layout");
  return { ok: "saved" };
}

/** Turns one kind of notification email on or off for the signed-in user. */
export async function setEmailTopic(topic: EmailTopic, on: boolean): Promise<{ ok: true } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "generic" };
  if (!EMAIL_TOPICS.includes(topic)) return { error: "generic" };
  const col = schema.user.emailOff;
  // In SQL, so two quick toggles can't overwrite each other.
  const next = on
    ? sql`array_remove(${col}, ${topic})`
    : sql`array_append(array_remove(${col}, ${topic}), ${topic})`;
  await db.update(schema.user).set({ emailOff: next, updatedAt: new Date() }).where(eq(schema.user.id, user.id));
  revalidatePath("/[locale]/portal/account", "page");
  return { ok: true };
}

export async function telegramLink(): Promise<{ url: string; minutes: number } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "generic" };
  if (!telegramConfigured()) return { error: "telegram_failed" };
  try {
    return await createLink(user.id);
  } catch (err) {
    console.error("[portal] telegram link failed:", err);
    return { error: "telegram_failed" };
  }
}

/** Polled by the account page while the user is in Telegram. */
export async function telegramLinked(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user?.telegramChatId);
}

export async function disconnectTelegram(form: FormData) {
  const user = await requireUser(localeOf(form));
  await unlink(user.id);
  revalidatePath("/[locale]/portal", "layout");
}

export async function sendTelegramTest(form: FormData) {
  const user = await requireUser(localeOf(form));
  if (!user.telegramChatId) return;
  const messages = user.locale === "en" ? en : fa;
  await telegramApi("sendMessage", { chat_id: user.telegramChatId, text: messages.telegramBot.test });
}

/* ------------------------------- Bale ------------------------------- */

export async function baleLink(): Promise<{ url: string; minutes: number } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "generic" };
  if (!baleConfigured()) return { error: "bale_failed" };
  try {
    return await baleLinks.createLink(user.id);
  } catch (err) {
    console.error("[portal] bale link failed:", err);
    return { error: "bale_failed" };
  }
}

/** Polled by the account page while the user is in Bale. */
export async function baleLinked(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user?.baleChatId);
}

export async function disconnectBale(form: FormData) {
  const user = await requireUser(localeOf(form));
  await baleLinks.unlink(user.id);
  revalidatePath("/[locale]/portal", "layout");
}

export async function sendBaleTest(form: FormData) {
  const user = await requireUser(localeOf(form));
  if (!user.baleChatId) return;
  const messages = user.locale === "en" ? en : fa;
  await baleApi("sendMessage", { chat_id: user.baleChatId, text: messages.baleBot.test });
}

/* ----------------------------- web push ----------------------------- */

/** Saves the subscription the browser just made; returns its row id. */
export async function savePushSubscription(value: unknown): Promise<{ id: string } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "generic" };
  if (!vapidKeys()) return { error: "push_failed" };
  const sub = parseSubscription(value);
  if (!sub) return { error: "push_failed" };
  const id = await saveSubscription(user.id, sub, (await headers()).get("user-agent") ?? "");
  revalidatePath("/[locale]/portal/account", "page");
  return { id };
}

/** Removes one of the signed-in user's devices (or this one, by endpoint). */
export async function removePushDevice(ref: { id?: string; endpoint?: string }) {
  const user = await getCurrentUser();
  if (!user) return;
  const mine = eq(schema.pushSubscription.userId, user.id);
  if (ref.id && UUID_RE.test(ref.id)) {
    await db.delete(schema.pushSubscription).where(and(mine, eq(schema.pushSubscription.id, ref.id)));
  } else if (ref.endpoint) {
    await db.delete(schema.pushSubscription).where(and(mine, eq(schema.pushSubscription.endpoint, ref.endpoint)));
  }
  revalidatePath("/[locale]/portal/account", "page");
}

/** A test notification to one device, or to all of the user's devices. Returns how many got it. */
export async function sendPushTest(id?: string): Promise<number> {
  const user = await getCurrentUser();
  if (!user) return 0;
  const mine = eq(schema.pushSubscription.userId, user.id);
  const subs = await db
    .select()
    .from(schema.pushSubscription)
    .where(id && UUID_RE.test(id) ? and(mine, eq(schema.pushSubscription.id, id)) : mine);
  const l = user.locale === "en" ? "en" : "fa";
  const t = (l === "en" ? en : fa).account;
  const sent = await sendPush(subs, {
    title: t.pushTestTitle,
    body: t.pushTestBody,
    url: `/${l}/portal/account`,
    tag: "push-test",
    lang: l,
    dir: l === "fa" ? "rtl" : "ltr",
  });
  revalidatePath("/[locale]/portal/account", "page");
  return sent;
}
