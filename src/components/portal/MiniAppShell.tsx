"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inTelegram, loadWebApp, type WebApp } from "@/lib/portal/miniapp";

type LoginState = "idle" | "signing-in" | "not-linked" | "failed";

/**
 * Makes the portal behave inside Telegram as a Mini App: tells Telegram it's
 * ready, follows Telegram's light/dark theme, drives Telegram's back button,
 * opens outside links through Telegram, and signs in a linked user on the
 * login page with the signed launch data. Renders nothing in a normal browser.
 */
/** Hides its children inside Telegram, e.g. Google sign-in, which Google refuses in in-app browsers. */
export function HideInTelegram({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => setHidden(inTelegram()), []);
  return hidden ? null : children;
}

export default function MiniAppShell({ locale }: { locale: "fa" | "en" }) {
  const t = useTranslations("portal.auth");
  const pathname = usePathname();
  const router = useRouter();
  const [app, setApp] = useState<WebApp | null>(null);
  const [login, setLogin] = useState<LoginState>("idle");
  const tried = useRef(false);
  const home = `/${locale}/portal`;
  const onLogin = pathname === `${home}/login`;

  // Start-up: ready, full height, theme.
  useEffect(() => {
    let off: (() => void) | undefined;
    loadWebApp().then((wa) => {
      if (!wa?.initData) return;
      setApp(wa);
      wa.ready();
      wa.expand();
      wa.disableVerticalSwipes?.();
      const theme = () => document.documentElement.classList.toggle("dark", wa.colorScheme === "dark");
      theme();
      wa.onEvent("themeChanged", theme);
      off = () => wa.offEvent("themeChanged", theme);
    });
    return () => off?.();
  }, []);

  // Telegram's back button stands in for the browser's, which a Mini App doesn't have.
  useEffect(() => {
    if (!app) return;
    const back = () => (window.history.length > 1 ? router.back() : router.push(home));
    if (pathname === home || onLogin) app.BackButton.hide();
    else app.BackButton.show();
    app.BackButton.onClick(back);
    return () => app.BackButton.offClick(back);
  }, [app, pathname, home, onLogin, router]);

  // Links that leave the portal open in Telegram's browser (or in Telegram itself).
  useEffect(() => {
    if (!app) return;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin === window.location.origin || !/^https?:$/.test(url.protocol)) return;
      e.preventDefault();
      if (url.hostname === "t.me") app.openTelegramLink(url.href);
      else app.openLink(url.href);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [app]);

  // Sign in with the launch data instead of showing the login form.
  useEffect(() => {
    if (!app || !onLogin || tried.current) return;
    tried.current = true;
    setLogin("signing-in");
    fetch("/api/auth/telegram-login/webapp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ initData: app.initData }),
    })
      .then(async (res) => {
        if (res.ok) {
          window.location.assign(home);
          return;
        }
        const body = (await res.json().catch(() => null)) as { code?: string } | null;
        setLogin(body?.code === "TELEGRAM_NOT_LINKED" ? "not-linked" : "failed");
      })
      .catch(() => setLogin("failed"));
  }, [app, onLogin, home]);

  if (!onLogin || login === "idle") return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-6 backdrop-blur-sm">
      <div className="grid max-w-sm gap-4 text-center" role="status">
        {login === "signing-in" ? (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("miniAppSigningIn")}
          </p>
        ) : (
          <>
            <p className="text-sm leading-7">{login === "not-linked" ? t("miniAppNotLinked") : t("miniAppFailed")}</p>
            <Button variant="outline" className="mx-auto w-fit" onClick={() => setLogin("idle")}>
              {t("miniAppContinue")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
