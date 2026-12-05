"use client";

import { useCallback, useEffect, useState } from "react";
import { savePushSubscription } from "@/lib/portal/actions/account";

export type PushSupport = "checking" | "ok" | "unsupported" | "ios-install";

function base64UrlToBytes(value: string) {
  const b64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function detectSupport(): PushSupport {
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

export type EnableResult = { ok: true; id: string; endpoint: string } | { ok: false; reason: "denied" | "dismissed" | "failed" };

/** This browser's push state, and turning it on (permission, subscribe, save on the server). */
export function usePushDevice(publicKey: string | null) {
  const [support, setSupport] = useState<PushSupport>("checking");
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [endpoint, setEndpoint] = useState<string | null>(null);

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

  const enable = useCallback(async (): Promise<EnableResult> => {
    if (!publicKey) return { ok: false, reason: "failed" };
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") return { ok: false, reason: result === "denied" ? "denied" : "dismissed" };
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
      if ("error" in res) return { ok: false, reason: "failed" };
      setEndpoint(sub.endpoint);
      return { ok: true, id: res.id, endpoint: sub.endpoint };
    } catch (err) {
      console.error(err);
      return { ok: false, reason: "failed" };
    }
  }, [publicKey]);

  const forget = useCallback(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => {});
    setEndpoint(null);
  }, []);

  return { support, permission, endpoint, enable, forget };
}
