"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BellRing, Check, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { sendPushTest } from "@/lib/portal/actions/account";
import { inTelegram } from "@/lib/portal/miniapp";
import { usePushDevice } from "./usePushDevice";

const DISMISSED = "karensa:push-prompt-dismissed";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Dashboard nudge for people with no device getting push yet: turn it on
 * here, or send a test (which turns it on first). "Later" hides it for two weeks.
 */
export default function PushPrompt({ publicKey }: { publicKey: string }) {
  const t = useTranslations("portal.dashboard");
  const ta = useTranslations("portal.account");
  const { support, permission, enable } = usePushDevice(publicKey);
  const [visible, setVisible] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"enable" | "test" | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    let dismissed = 0;
    try {
      dismissed = Number(localStorage.getItem(DISMISSED) ?? 0);
    } catch {
      /* private mode */
    }
    // Inside Telegram's in-app browser web push doesn't work.
    setVisible(Date.now() - dismissed > SNOOZE_MS && !inTelegram());
  }, []);

  if (!visible || support === "checking" || support === "unsupported" || permission === "denied") return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED, String(Date.now()));
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  const turnOn = async () => {
    const res = await enable();
    if (res.ok) {
      setDeviceId(res.id);
      return res.id;
    }
    if (res.reason === "denied") toast.error(ta("pushDenied"));
    else if (res.reason === "failed") toast.error(ta("errors.push_failed"));
    return null;
  };

  const onEnable = () => {
    setBusy("enable");
    start(async () => {
      if (await turnOn()) toast.success(ta("pushEnabled"));
      setBusy(null);
    });
  };

  const onTest = () => {
    setBusy("test");
    start(async () => {
      const id = deviceId ?? (await turnOn());
      if (id) {
        const sent = await sendPushTest(id);
        if (sent) toast.success(ta("pushTestSent"));
        else toast.error(ta("pushTestFailed"));
      }
      setBusy(null);
    });
  };

  const on = Boolean(deviceId);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center md:p-5">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          {on ? <Check className="size-5" aria-hidden /> : <BellRing className="size-5" aria-hidden />}
        </span>
        <div className="grid gap-1">
          <p className="text-sm font-semibold">{on ? t("pushDoneTitle") : t("pushTitle")}</p>
          <p className="text-sm leading-6 text-muted-foreground">
            {on ? t("pushDoneBody") : support === "ios-install" ? ta("pushIosHint") : t("pushBody")}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {support === "ok" && !on && (
          <Button onClick={onEnable} disabled={busy !== null}>
            {busy === "enable" ? <Loader2 className="animate-spin" aria-hidden /> : <BellRing aria-hidden />}
            {t("pushEnable")}
          </Button>
        )}
        {support === "ok" && (
          <Button variant="outline" onClick={onTest} disabled={busy !== null}>
            {busy === "test" ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="rtl:-scale-x-100" />}
            {t("pushTest")}
          </Button>
        )}
        {on ? (
          <Button variant="ghost" size="icon" onClick={() => setVisible(false)} aria-label={t("pushClose")} title={t("pushClose")}>
            <X aria-hidden />
          </Button>
        ) : (
          <Button variant="ghost" onClick={dismiss} disabled={busy !== null}>
            {t("pushLater")}
          </Button>
        )}
      </div>
    </Card>
  );
}
