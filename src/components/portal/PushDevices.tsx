"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BellOff, BellRing, Loader2, Monitor, Send, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { removePushDevice, savePushSubscription, sendPushTest } from "@/lib/portal/actions/account";

export type PushDevice = { id: string; endpoint: string; label: string; since: string; lastSent: string | null };

type Support = "checking" | "ok" | "unsupported" | "ios-install";

function base64UrlToBytes(value: string) {
  const b64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function detectSupport(): Support {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const works = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // iOS only offers push to a web app added to the home screen.
  if (ios && !standalone) return "ios-install";
  return works ? "ok" : "unsupported";
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  const reg = existing ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  return navigator.serviceWorker.ready.then(() => reg);
}

/**
 * Push notifications per browser: each phone, laptop or browser profile
 * subscribes on its own, and the list shows every device on the account.
 */
export default function PushDevices({ publicKey, devices }: { publicKey: string | null; devices: PushDevice[] }) {
  const t = useTranslations("portal.account");
  const router = useRouter();
  const [support, setSupport] = useState<Support>("checking");
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const s = detectSupport();
    setSupport(s);
    if (s !== "ok") return;
    setPermission(Notification.permission);
    navigator.serviceWorker
      .getRegistration("/")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setEndpoint(sub?.endpoint ?? null))
      .catch(() => {});
  }, []);

  const current = endpoint ? devices.find((d) => d.endpoint === endpoint) : undefined;

  const enable = () =>
    start(async () => {
      if (!publicKey) return;
      try {
        const result = await Notification.requestPermission();
        setPermission(result);
        if (result !== "granted") {
          if (result === "denied") toast.error(t("pushDenied"));
          return;
        }
        const reg = await registration();
        const key = base64UrlToBytes(publicKey);
        let sub = await reg.pushManager.getSubscription();
        // A subscription made with an older key can't be reused.
        const sameKey =
          sub?.options.applicationServerKey &&
          new Uint8Array(sub.options.applicationServerKey).every((b, i) => b === key[i]);
        if (sub && !sameKey) {
          await sub.unsubscribe();
          sub = null;
        }
        sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const res = await savePushSubscription(sub.toJSON());
        if ("error" in res) {
          toast.error(t("errors.push_failed"));
          return;
        }
        setEndpoint(sub.endpoint);
        toast.success(t("pushEnabled"));
        router.refresh();
      } catch (err) {
        console.error(err);
        toast.error(t("errors.push_failed"));
      }
    });

  const remove = (device: PushDevice) => {
    setBusyId(device.id);
    start(async () => {
      if (device.endpoint === endpoint) {
        const reg = await navigator.serviceWorker.getRegistration("/");
        await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => {});
        setEndpoint(null);
      }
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
