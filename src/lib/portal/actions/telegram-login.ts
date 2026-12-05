"use server";

import { headers } from "next/headers";
import { asLocale } from "../access";
import { telegramConfigured } from "../telegram-link";
import { loginStatus, startLogin, type LoginStatus } from "../telegram-login";

export type TelegramLoginStart =
  | { url: string; code: string; secret: string; expiresAt: number }
  | { error: "telegramFailed" | "telegramTooMany" };

export async function startTelegramLogin(locale: string): Promise<TelegramLoginStart> {
  if (!telegramConfigured()) return { error: "telegramFailed" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  try {
    const res = await startLogin({ locale: asLocale(locale), userAgent: h.get("user-agent") ?? "", ip });
    return res ?? { error: "telegramTooMany" };
  } catch (err) {
    console.error("[portal] telegram login start failed:", err);
    return { error: "telegramFailed" };
  }
}

/** Polled by the login page while the person is in Telegram. */
export async function telegramLoginState(secret: string): Promise<LoginStatus> {
  if (typeof secret !== "string" || secret.length > 100) return "expired";
  return loginStatus(secret);
}
