"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BellOff, BellRing, Loader2, Monitor, Send, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { removePushDevice, sendPushTest } from "@/lib/portal/actions/account";
import { usePushDevice } from "./usePushDevice";

export type PushDevice = { id: string; endpoint: string; label: string; since: string; lastSent: string | null };

/**
 * Push notifications per browser: each phone, laptop or browser profile
 * subscribes on its own, and the list shows every device on the account.
 */
export default function PushDevices({ publicKey, devices }: { publicKey: string | null; devices: PushDevice[] }) {
  const t = useTranslations("portal.account");
  const router = useRouter();
  const { support, permission, endpoint, enable: subscribe, forget } = usePushDevice(publicKey);
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const current = endpoint ? devices.find((d) => d.endpoint === endpoint) : undefined;

  const enable = () =>
    start(async () => {
      const res = await subscribe();
      if (res.ok) {
        toast.success(t("pushEnabled"));
        router.refresh();
      } else if (res.reason === "denied") toast.error(t("pushDenied"));
      else if (res.reason === "failed") toast.error(t("errors.push_failed"));
    });

  const remove = (device: PushDevice) => {
    setBusyId(device.id);
    start(async () => {
      if (device.endpoint === endpoint) await forget();
      await removePushDevice({ id: device.id });
      setBusyId(null);
      toast.success(t("pushRemoved"));
      router.refresh();
    });
  };

  const test = (device: PushDevice) => {
    setBusyId(device.id);
    start(async () => {
      const sent = await sendPushTest(device.id);
      setBusyId(null);
      if (sent) toast.success(t("pushTestSent"));
      else {
        toast.error(t("pushTestFailed"));
        router.refresh();
      }
    });
  };

  return (
    <div className="grid gap-5">
      {/* This browser */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4">
        <div className="grid gap-1">
          <span className="text-sm font-medium">{t("pushThisDevice")}</span>
          <span className="text-sm text-muted-foreground">
            {support === "checking"
              ? "…"
              : support === "ios-install"
                ? t("pushIosHint")
                : support === "unsupported"
                  ? t("pushUnsupported")
                  : !publicKey
                    ? t("pushNotConfigured")
                    : permission === "denied"
                      ? t("pushBlocked")
                      : current
                        ? t("pushOnHere")
                        : t("pushOffHere")}
          </span>
        </div>
        {support === "ok" && publicKey && permission !== "denied" && !current && (
          <Button onClick={enable} disabled={pending} className="shrink-0">
            {pending && !busyId ? <Loader2 className="animate-spin" aria-hidden /> : <BellRing aria-hidden />}
            {t("pushEnable")}
          </Button>
        )}
        {current && (
          <Button variant="outline" onClick={() => remove(current)} disabled={pending} className="shrink-0">
            {busyId === current.id ? <Loader2 className="animate-spin" aria-hidden /> : <BellOff aria-hidden />}
            {t("pushDisableHere")}
          </Button>
        )}
      </div>

      {/* Every device on the account */}
      {devices.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {devices.map((d) => {
            const mobile = /iPhone|iPad|Android/.test(d.label);
            const Icon = mobile ? Smartphone : Monitor;
            const busy = busyId === d.id;
            return (
              <li key={d.id} className="flex items-center gap-3 p-3 ps-4">
                <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="truncate text-sm font-medium">{d.label}</span>
                    {d.endpoint === endpoint && <Badge tone="blue">{t("pushThisDeviceBadge")}</Badge>}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {t("pushSince", { date: d.since })}
                    {d.lastSent && <> · {t("pushLastSent", { date: d.lastSent })}</>}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => test(d)}
                  disabled={pending}
                  aria-label={t("pushTest")}
                  title={t("pushTest")}
                >
                  {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden className="rtl:-scale-x-100" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(d)}
                  disabled={pending}
                  aria-label={t("pushRemove")}
                  title={t("pushRemove")}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("pushNone")}</p>
      )}
    </div>
  );
}
