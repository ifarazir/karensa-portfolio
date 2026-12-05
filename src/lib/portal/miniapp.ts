"use client";

/**
 * Running as a Telegram Mini App. Telegram puts the launch data in the URL
 * hash (#tgWebAppData=…) of the first page; we remember that for the tab so
 * later pages know too. telegram-web-app.js is loaded only then, so normal
 * visitors never fetch it.
 */

export type WebApp = {
  initData: string;
  colorScheme: "light" | "dark";
  platform: string;
  ready(): void;
  expand(): void;
  openLink(url: string): void;
  openTelegramLink(url: string): void;
  onEvent(event: string, cb: () => void): void;
  offEvent(event: string, cb: () => void): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  disableVerticalSwipes?(): void;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
};

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

const FLAG = "karensa:tg-mini-app";

export function inTelegram() {
  if (typeof window === "undefined") return false;
  try {
    if (window.location.hash.includes("tgWebAppData=")) {
      sessionStorage.setItem(FLAG, "1");
      return true;
    }
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

let loading: Promise<WebApp | null> | null = null;

export function loadWebApp(): Promise<WebApp | null> {
  if (!inTelegram()) return Promise.resolve(null);
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  loading ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-web-app.js";
    s.async = true;
    s.onload = () => resolve(window.Telegram?.WebApp ?? null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return loading;
}
