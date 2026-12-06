"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { telegramGroupLink, telegramGroupLinked } from "@/lib/portal/actions/telegram-group";

/**
 * "Connect a Telegram group": gets a one-time startgroup link, opens it, and
 * polls until the bot reports that a group was linked to the project.
 */
export default function GroupConnect({
  projectId,
  locale,
  relink = false,
}: {
  projectId: string;
  locale: "fa" | "en";
  relink?: boolean;
}) {
  const t = useTranslations("portal.projectGroup");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<{ url: string; minutes: number } | null>(null);

  useEffect(() => {
    if (!link) return;
    const timer = setInterval(async () => {
      if (await telegramGroupLinked(projectId)) {
        clearInterval(timer);
        toast.success(t("linkedToast"));
        setLink(null);
        router.refresh();
      }
    }, 3000);
    const expiry = setTimeout(() => setLink(null), link.minutes * 60 * 1000);
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
    };
  }, [link, projectId, router, t]);

  if (link) {
    return (
      <div className="grid gap-3">
        <Button asChild className="w-fit">
          <a href={link.url} target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {t("openTelegram")}
          </a>
        </Button>
        <p className="flex items-start gap-2 text-sm leading-6 text-muted-foreground" role="status">
          <Loader2 className="mt-1 size-4 shrink-0 animate-spin" aria-hidden />
          {t("waiting")}
        </p>
        <p className="text-xs text-muted-foreground">{t("linkValid", { minutes: link.minutes })}</p>
      </div>
    );
  }

  return (
    <Button
      className="w-fit"
      variant={relink ? "outline" : "default"}
      size={relink ? "sm" : "default"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await telegramGroupLink(projectId, locale);
          if ("error" in res) {
            toast.error(t(res.error === "telegram_failed" ? "errors.telegram_failed" : "errors.generic"));
            return;
          }
          setLink(res);
          // Opening right away works on most browsers; the button stays as a fallback.
          window.open(res.url, "_blank", "noopener");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="rtl:-scale-x-100" />}
      {relink ? t("relink") : t("connect")}
    </Button>
  );
}
