"use client";

/**
 * Running as a Telegram or Bale Mini App. The bots' buttons open the portal
 * with ?miniapp=telegram|bale (see miniAppUrl in telegram.ts), and Telegram
 * also puts its launch data in the URL hash (#tgWebAppData=…), e.g. from the
 * bot's menu button. We remember that for the tab so later pages know too.
 * The messenger's SDK is loaded only then, so normal visitors never fetch it.
 */

export type Messenger = "telegram" | "bale";

/** What the portal uses of Telegram.WebApp; Bale.WebApp copies it, minus a few. */
export type WebApp = {
  initData: string;
  colorScheme: "light" | "dark";
  platform?: string;
  ready(): void;
  expand(): void;
  openLink(url: string): void;
  openTelegramLink?(url: string): void;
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
    Bale?: { WebApp?: WebApp };
  }
}

const FLAG = "karensa:mini-app";

const SDK: Record<Messenger, { src: string; get: () => WebApp | undefined }> = {
  telegram: { src: "https://telegram.org/js/telegram-web-app.js", get: () => window.Telegram?.WebApp },
  bale: { src: "https://tapi.bale.ai/miniapp.js", get: () => window.Bale?.WebApp },
};

export function miniAppMessenger(): Messenger | null {
  if (typeof window === "undefined") return null;
  try {
    const asked = new URLSearchParams(window.location.search).get("miniapp");
    // Bale may copy Telegram's hash too, so its own marker comes first.
    const found: Messenger | null =
      asked === "bale" ? "bale" : asked === "telegram" || window.location.hash.includes("tgWebAppData=") ? "telegram" : null;
    if (found) {
      sessionStorage.setItem(FLAG, found);
      return found;
    }
    const saved = sessionStorage.getItem(FLAG);
    return saved === "telegram" || saved === "bale" ? saved : null;
  } catch {
    return null;
  }
}

export function inMiniApp() {
  return miniAppMessenger() !== null;
}

let loading: Promise<WebApp | null> | null = null;

export function loadWebApp(): Promise<WebApp | null> {
  const messenger = miniAppMessenger();
  if (!messenger) return Promise.resolve(null);
  const sdk = SDK[messenger];
  const ready = sdk.get();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = sdk.src;
    s.async = true;
    s.onload = () => resolve(sdk.get() ?? null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return loading;
}
