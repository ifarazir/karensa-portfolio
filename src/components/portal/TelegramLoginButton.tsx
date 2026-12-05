"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startTelegramLogin, telegramLoginState } from "@/lib/portal/actions/telegram-login";

type Started = { url: string; code: string; secret: string; expiresAt: number };
type Status = "pending" | "waiting" | "approved" | "denied" | "unknown" | "expired" | "used" | "failed";

export function TelegramLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#2AABEE" />
      <path
        fill="#fff"
        d="M5.43 11.86l10.1-3.9c.47-.17.88.11.73.82l-1.72 8.1c-.13.58-.47.72-.95.45l-2.63-1.94-1.27 1.22c-.14.14-.26.26-.53.26l.19-2.67 4.86-4.39c.21-.19-.05-.29-.33-.11l-6 3.78-2.59-.81c-.56-.18-.57-.56.12-.83z"
      />
    </svg>
  );
}

/** Finishes sign-in with an approved request's secret, then opens the portal. */
export async function completeTelegramLogin(locale: string, body: object, path = "/api/auth/telegram-login/complete") {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) return false;
  window.location.assign(`/${locale}/portal`);
  return true;
}

/**
 * "Sign in with Telegram": shows a code, opens the bot, and waits until the
 * person approves in Telegram (see lib/portal/telegram-login.ts).
 */
export default function TelegramLoginButton({ locale }: { locale: "fa" | "en" }) {
  const t = useTranslations("portal.auth");
  const [pending, start] = useTransition();
  const [req, setReq] = useState<Started | null>(null);
  const [status, setStatus] = useState<Status>("pending");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!req || !["pending", "waiting"].includes(status)) return;
    const timer = setInterval(async () => {
      if (Date.now() > req.expiresAt) {
        setStatus("expired");
        return;
      }
      const next = await telegramLoginState(req.secret).catch(() => null);
      if (!next || next === status) return;
      setStatus(next);
      if (next === "approved" && !(await completeTelegramLogin(locale, { secret: req.secret }))) setStatus("failed");
    }, 2000);
    return () => clearInterval(timer);
  }, [req, status, locale]);

  const begin = () =>
    start(async () => {
      setError(null);
      const res = await startTelegramLogin(locale);
      if ("error" in res) {
        setError(t(res.error));
        return;
      }
      setReq(res);
      setStatus("pending");
      window.open(res.url, "_blank", "noopener");
    });

  if (!req) {
    return (
      <div className="grid gap-2">
        <Button type="button" variant="outline" className="w-full" disabled={pending} onClick={begin}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <TelegramLogo className="size-4" />}
          {t("telegram")}
        </Button>
        {error && (
          <p className="flex items-center gap-1.5 text-xs text-destructive" role="alert">
            <CircleAlert className="size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>
    );
  }

  const done = !["pending", "waiting", "approved"].includes(status);
  const message =
    status === "pending"
      ? t("telegramPending")
      : status === "waiting"
        ? t("telegramWaiting")
        : status === "approved"
          ? t("telegramSigningIn")
          : status === "denied"
            ? t("telegramDenied")
            : status === "unknown"
              ? t("telegramUnknown")
              : status === "failed"
                ? t("telegramFailed")
                : t("telegramExpired");

  return (
    <div className="grid gap-4 rounded-lg border bg-muted/40 p-4 text-center">
      <div className="grid gap-1">
        <span className="text-xs text-muted-foreground">{t("telegramCode")}</span>
        {/* The trailing letter-spacing would push the digits off centre; the padding balances it. */}
        <span className="justify-self-center ps-[0.3em] text-3xl font-bold tabular-nums tracking-[0.3em]" dir="ltr">{req.code}</span>
      </div>
      {!done && <p className="text-sm leading-6 text-muted-foreground">{t("telegramSteps")}</p>}
      {!done && status !== "approved" && (
        <Button asChild className="w-full">
          <a href={req.url} target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {t("telegramOpen")}
          </a>
        </Button>
      )}
      <p
        className={done ? "text-sm leading-6 text-destructive" : "flex items-center justify-center gap-2 text-sm text-muted-foreground"}
        role="status"
      >
        {!done && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />}
        {message}
      </p>
      <div className="flex justify-center gap-2">
        {done && (
          <Button type="button" variant="outline" size="sm" onClick={begin} disabled={pending}>
            {t("telegramRetry")}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={() => setReq(null)}>
          {t("telegramCancel")}
        </Button>
      </div>
    </div>
  );
}
