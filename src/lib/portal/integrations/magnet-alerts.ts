import "server-only";
import { magnetAlert, type MagnetAlert } from "../notify";

/**
 * What MagnetFood's server tells its own team: a printer that went off, a
 * server error, a late backup. It decides what is worth a message and when;
 * this only checks the shape and passes it on (see magnetAlert).
 */

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseAlert(body: unknown): MagnetAlert | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const title = text(b.title, 200);
  const url = text(b.url, 500);
  if (!title || !/^https?:\/\//.test(url)) return null;
  const facts = (Array.isArray(b.facts) ? b.facts : [])
    .slice(0, 10)
    .map((f: Record<string, unknown> | null) => ({ label: text(f?.label, 60), value: text(f?.value, 600) }))
    .filter((f) => f.label && f.value);
  return {
    level: b.level === "danger" || b.level === "success" ? b.level : "warn",
    title,
    restaurant: text(b.restaurant, 120) || null,
    facts,
    text: text(b.text, 4000) || null,
    url,
  };
}

/* ------------------------------ silence ------------------------------ */

/** MagnetFood says it is alive every five minutes. */
const SILENT_MS = 20 * 60 * 1000;
const MAGNET_URL = "https://bo.magnetfood.com/health";

// On globalThis because the route and instrumentation.ts are separate bundles.
// Kept in memory only: after a restart, watching starts again with the first
// heartbeat, so a portal that has never heard from MagnetFood stays quiet.
type Watch = { at: number; told: boolean };
const g = globalThis as unknown as { magnetWatch?: Watch };

/** False when no chat took it. */
async function tell(alert: Pick<MagnetAlert, "level" | "title" | "text">) {
  try {
    const { reached } = await magnetAlert({ ...alert, restaurant: null, facts: [], url: MAGNET_URL });
    return reached > 0;
  } catch (err) {
    console.error("[magnet] notify:", err);
    return false;
  }
}

export function heartbeat() {
  const wasSilent = g.magnetWatch?.told ?? false;
  g.magnetWatch = { at: Date.now(), told: false };
  if (wasSilent) {
    // Not awaited: MagnetFood is waiting for the answer.
    void tell({ level: "success", title: "سرور مگنت‌فود دوباره جواب می‌دهد", text: null });
  }
}

/** Runs every minute (instrumentation.ts). */
export async function checkSilence() {
  const w = g.magnetWatch;
  if (!w || w.told || Date.now() - w.at < SILENT_MS) return;
  w.told = true;
  const reached = await tell({
    level: "danger",
    title: "از سرور مگنت‌فود خبری نیست",
    text: "۲۰ دقیقه است که سرور مگنت‌فود اعلام زنده‌بودن نکرده است. شاید سرور یا سرویس Worker خاموش است، یا اینترنت بین دو سرور قطع شده. تا وصل شدن دوباره، هشدار رستوران‌ها هم نمی‌رسد.",
  });
  // Nobody heard: the next minute tries again.
  if (!reached) w.told = false;
}
