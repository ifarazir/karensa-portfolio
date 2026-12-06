"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getCurrentUser, projectAccess, requireUser } from "../access";
import { db, schema } from "../db";
import { localeOf, uuid, UUID_RE } from "../form";
import { telegramApi } from "../telegram";
import { createGroupLink, unlinkGroup } from "../telegram-group";
import { telegramConfigured } from "../telegram-link";
import fa from "../../../../messages/portal/fa.json";
import en from "../../../../messages/portal/en.json";
import type { Locale } from "../access";

/** Whoever manages the project (admins, the project's staff) links its group. */
async function managed(projectId: string) {
  const user = await getCurrentUser();
  if (!user || !UUID_RE.test(projectId)) return false;
  return (await projectAccess(user, projectId)).canManage;
}

export async function telegramGroupLink(
  projectId: string,
  locale: Locale,
): Promise<{ url: string; minutes: number } | { error: string }> {
  if (!(await managed(projectId))) return { error: "generic" };
  if (!telegramConfigured()) return { error: "telegram_failed" };
  try {
    return await createGroupLink(projectId, locale === "en" ? "en" : "fa");
  } catch (err) {
    console.error("[portal] telegram group link failed:", err);
    return { error: "telegram_failed" };
  }
}

/** Polled while the person picks the group in Telegram: linked once the token is used. */
export async function telegramGroupLinked(projectId: string): Promise<boolean> {
  if (!(await managed(projectId))) return false;
  const [p] = await db
    .select({ chatId: schema.project.telegramGroupChatId, token: schema.project.telegramGroupLinkToken })
    .from(schema.project)
    .where(eq(schema.project.id, projectId));
  return Boolean(p?.chatId && !p.token);
}

export async function disconnectTelegramGroup(form: FormData) {
  await requireUser(localeOf(form));
  const projectId = uuid(form, "projectId");
  if (!(await managed(projectId))) return;
  await unlinkGroup(projectId);
  revalidatePath("/[locale]/portal", "layout");
}

export async function sendTelegramGroupTest(form: FormData) {
  await requireUser(localeOf(form));
  const projectId = uuid(form, "projectId");
  if (!(await managed(projectId))) return;
  const [p] = await db
    .select({ name: schema.project.name, chatId: schema.project.telegramGroupChatId, locale: schema.project.telegramGroupLocale })
    .from(schema.project)
    .where(eq(schema.project.id, projectId));
  if (!p?.chatId) return;
  const text = (p.locale === "en" ? en : fa).telegramBot.groupTest.replace("{project}", p.name);
  await telegramApi("sendMessage", { chat_id: p.chatId, text });
}
