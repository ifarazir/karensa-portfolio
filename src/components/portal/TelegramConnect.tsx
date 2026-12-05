"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { telegramLink, telegramLinked } from "@/lib/portal/actions/account";

/**
 * "Connect Telegram": asks the server for a one-time t.me link, opens it, and
 * polls until the bot reports the link so the page can show the new state.
 */
export default function TelegramConnect() {
  const t = useTranslations("portal.account");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<{ url: string; minutes: number } | null>(null);

  useEffect(() => {
    if (!link) return;
    const timer = setInterval(async () => {
      if (await telegramLinked()) {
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
  }, [link, router, t]);

  if (link) {
    return (
      <div className="grid gap-3">
        <Button asChild className="w-fit">
          <a href={link.url} target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {t("openTelegram")}
          </a>
        </Button>
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t("waiting")}
        </p>
        <p className="text-xs text-muted-foreground">{t("linkValid", { minutes: link.minutes })}</p>
      </div>
    );
  }

  return (
    <Button
      className="w-fit"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await telegramLink();
          if ("error" in res) {
            toast.error(t(`errors.${res.error as "generic" | "telegram_failed"}`));
            return;
          }
          setLink(res);
          // Opening right away works on most browsers; the button stays as a fallback.
          window.open(res.url, "_blank", "noopener");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="rtl:-scale-x-100" />}
      {t("connect")}
    </Button>
  );
}
