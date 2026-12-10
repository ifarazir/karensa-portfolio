"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
  /** Outside the panel shell (its layout failed), so fill the screen. */
  fullPage?: boolean;
};

const RELOADED_KEY = "portal:chunk-reload";

/** A deploy replaced the scripts this tab was started with. */
const isStaleBuild = (error: Error) =>
  error.name === "ChunkLoadError" || /Loading (CSS )?chunk|Failed to fetch dynamically imported module/i.test(error.message);

/** Sends the error to the server log, where Dokploy shows it next to the server's own errors. */
function report(error: Error & { digest?: string }) {
  const body = JSON.stringify({
    message: String(error.message ?? "").slice(0, 1000),
    name: error.name,
    digest: error.digest,
    stack: String(error.stack ?? "").slice(0, 4000),
    url: location.href,
  });
  try {
    if (!navigator.sendBeacon?.("/api/portal/client-error", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/portal/client-error", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Reporting must never throw from the error page itself.
  }
}

/**
 * Error boundary for the panel. Instead of Next's blank "Application error"
 * page it keeps the user in the panel with a retry, and logs the error on
 * the server. A tab left open across a deploy reloads itself once.
 */
export default function PortalError({ error, reset, fullPage = false }: Props) {
  const t = useTranslations("portal.errorPage");
  const locale = useLocale();

  useEffect(() => {
    report(error);
    // Once a minute at most, so a chunk that is really missing can't loop.
    if (isStaleBuild(error) && Date.now() - Number(sessionStorage.getItem(RELOADED_KEY) ?? 0) > 60_000) {
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
      location.reload();
    }
  }, [error]);

  return (
    <div className={cn("flex flex-1 items-center justify-center p-6", fullPage && "min-h-svh")}>
      <div role="alert" className="grid w-full max-w-md justify-items-center gap-4 rounded-xl border bg-card p-8 text-center shadow-sm">
        <AlertTriangle className="size-8 text-destructive" aria-hidden />
        <div className="grid gap-2">
          <h1 className="text-lg font-semibold">{t("title")}</h1>
          <p className="text-sm leading-6 text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => reset()}>
            <RotateCw aria-hidden />
            {t("retry")}
          </Button>
          <Button variant="outline" onClick={() => location.reload()}>
            {t("reload")}
          </Button>
          <Button variant="ghost" asChild>
            <Link href={`/${locale}/portal`}>{t("home")}</Link>
          </Button>
        </div>
        {error.digest && (
          <p className="text-xs text-muted-foreground">
            {t("code")}: <span dir="ltr" className="font-mono">{error.digest}</span>
          </p>
        )}
      </div>
    </div>
  );
}
