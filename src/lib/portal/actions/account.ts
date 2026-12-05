"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getCurrentUser, requireUser } from "../access";
import { db, schema } from "../db";
import { localeOf, str, type FormState } from "../form";
import { telegramApi } from "../telegram";
import { createLink, telegramConfigured, unlink } from "../telegram-link";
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
