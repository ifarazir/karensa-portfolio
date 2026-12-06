"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { baleLink, baleLinked, telegramLink, telegramLinked } from "@/lib/portal/actions/account";

const KINDS = {
  telegram: {
    link: telegramLink,
    linked: telegramLinked,
    keys: { connect: "connect", open: "openTelegram", waiting: "waiting", toast: "linkedToast" },
  },
  bale: {
    link: baleLink,
    linked: baleLinked,
    keys: { connect: "baleConnect", open: "openBale", waiting: "baleWaiting", toast: "baleLinkedToast" },
  },
} as const;

/**
 * "Connect Telegram" / "Connect Bale": asks the server for a one-time link to
 * the bot, opens it, and polls until the bot reports the link so the page can
 * show the new state.
 */
export default function MessengerConnect({ kind }: { kind: keyof typeof KINDS }) {
  const t = useTranslations("portal.account");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<{ url: string; minutes: number } | null>(null);
  const k = KINDS[kind];

  useEffect(() => {
    if (!link) return;
    const timer = setInterval(async () => {
      if (await k.linked()) {
        clearInterval(timer);
        toast.success(t(k.keys.toast));
        setLink(null);
        router.refresh();
      }
    }, 3000);
    const expiry = setTimeout(() => setLink(null), link.minutes * 60 * 1000);
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
    };
  }, [link, router, t, k]);

  if (link) {
    return (
      <div className="grid gap-3">
        <Button asChild className="w-fit">
          <a href={link.url} target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {t(k.keys.open)}
          </a>
        </Button>
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t(k.keys.waiting)}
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
          const res = await k.link();
          if ("error" in res) {
            toast.error(t(`errors.${res.error as "generic" | "telegram_failed" | "bale_failed"}`));
            return;
          }
          setLink(res);
          // Opening right away works on most browsers; the button stays as a fallback.
          window.open(res.url, "_blank", "noopener");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="rtl:-scale-x-100" />}
      {t(k.keys.connect)}
    </Button>
  );
}
