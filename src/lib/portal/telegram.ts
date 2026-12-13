import "server-only";
import { deflateSync } from "node:zlib";
import { escapeHtml, siteUrl } from "./email";

/**
 * Team alerts in Telegram. Each alert is a card: sent as an HTML widget
 * (Bot API 10.4 sendWidget) with link buttons under it. Widgets only reach a
 * private chat with the bot in production, so groups get, and any failure
 * falls back to, a formatted text message with the same data and buttons.
 */

export type Tone = "neutral" | "info" | "warn" | "danger" | "success";

export type TelegramCard = {
  /** Language of the labels; sets the card's direction. */
  locale: "fa" | "en";
  emoji: string;
  /** What happened, e.g. "New request". */
  kicker: string;
  /** Hex colour for the kicker and the in-card buttons. */
  accent: string;
  /** Where it happened, outermost first: brand, project. */
  context: string[];
  title: string;
  /** Short id shown beside the title, e.g. "R-12". */
  reference?: string;
  chips: { text: string; tone?: Tone }[];
  facts: { icon: string; label: string; value: string }[];
  /**
   * Long text (description, answers, message), shown clamped with a toggle.
   * `entries` (question → answer) lets the text message bold each question.
   */
  section?: { icon: string; label: string; text: string; entries?: { label: string; value: string }[] };
  /** Main link: the card's copy button copies it. */
  url: string;
  buttons: { text: string; url: string }[];
  labels: { more: string; less: string; copy: string; copied: string };
};

/* ------------------------------ widget ------------------------------ */

const MAX_HTML_BYTES = 32_768;
const MAX_ZLIB_BYTES = 4_096;
const SECTION_CHARS = [1600, 1000, 600, 300, 0];

const TONE_CSS = `
.c.info{background:rgba(59,130,246,.16);color:#2563eb}
.c.warn{background:rgba(245,158,11,.18);color:#b45309}
.c.danger{background:rgba(239,68,68,.16);color:#dc2626}
.c.success{background:rgba(34,197,94,.16);color:#15803d}
@media (prefers-color-scheme:dark){
.c.info{color:#93c5fd}.c.warn{color:#fcd34d}.c.danger{color:#fca5a5}.c.success{color:#86efac}}`;

/** Text for a JS string literal inside an inline <script>. */
const js = (s: string) => JSON.stringify(s).replace(/</g, "\\u003c");

export function clip(text: string, max: number) {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

function widgetHtml(card: TelegramCard, sectionChars: number) {
  const e = escapeHtml;
  const section = card.section && sectionChars > 0 ? clip(card.section.text, sectionChars) : "";
  return `<!doctype html><html lang="${card.locale}" dir="${card.locale === "fa" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{--tx:#1c1917;--mu:#78716c;--ln:rgba(120,113,108,.22);--sf:rgba(120,113,108,.12);--ac:${card.accent}}
@media (prefers-color-scheme:dark){:root{--tx:#f5f5f4;--mu:#a8a29e;--ln:rgba(168,162,158,.24);--sf:rgba(168,162,158,.16)}}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:transparent}
body{font:14px/1.7 -apple-system,BlinkMacSystemFont,"Segoe UI",Vazirmatn,Tahoma,sans-serif;color:var(--tx);padding:12px 14px 14px;-webkit-font-smoothing:antialiased}
.k{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--mu);min-width:0}
.k b{color:var(--ac);font-weight:700;white-space:nowrap}
.k i{width:7px;height:7px;border-radius:50%;background:var(--ac);flex:none}
.k span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
h1{font-size:17px;line-height:1.55;font-weight:700;margin:8px 0 10px;overflow-wrap:anywhere}
h1 small{font:500 12px ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--mu);margin-inline-start:6px;direction:ltr;unicode-bidi:isolate}
.cs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.c{font-size:12px;line-height:1.9;padding:0 9px;border-radius:999px;background:var(--sf)}${TONE_CSS}
dl{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;font-size:13px;padding:10px 0;border-top:1px solid var(--ln)}
dt{color:var(--mu);white-space:nowrap}dd{min-width:0;overflow-wrap:anywhere}
.s{border-top:1px solid var(--ln);padding-top:10px}
.s h2{font-size:12px;font-weight:500;color:var(--mu);margin-bottom:4px}
.t{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13.5px;line-height:1.9;unicode-bidi:plaintext}
.t.x{display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.b{display:flex;gap:16px;margin-top:10px}
button{all:unset;cursor:pointer;font-size:12.5px;font-weight:600;color:var(--ac)}
</style></head><body>
<div class="k"><i></i><b>${card.emoji} ${e(card.kicker)}</b>${card.context.length ? `<span dir="auto">${card.context.map(e).join(" · ")}</span>` : ""}</div>
<h1 dir="auto">${e(card.title)}${card.reference ? `<small>${e(card.reference)}</small>` : ""}</h1>
${card.chips.length ? `<div class="cs">${card.chips.map((c) => `<span class="c ${c.tone ?? "neutral"}">${e(c.text)}</span>`).join("")}</div>` : ""}
${card.facts.length ? `<dl>${card.facts.map((f) => `<dt>${e(f.label)}</dt><dd dir="auto">${e(f.value)}</dd>`).join("")}</dl>` : ""}
${section ? `<div class="s"><h2>${e(card.section!.label)}</h2><div class="t x" id="t">${e(section)}</div></div>` : ""}
<div class="b">${section ? `<button id="m">${e(card.labels.more)}</button>` : ""}<button id="c">${e(card.labels.copy)}</button></div>
<script>
(function(){var W=window.TelegramWidget,R=document.documentElement.style;
function th(){var p=W&&W.themeParams;if(!p)return;p.text_color&&R.setProperty('--tx',p.text_color);p.hint_color&&R.setProperty('--mu',p.hint_color)}
th();W&&W.onEvent&&W.onEvent('themeChanged',th);
var t=document.getElementById('t'),m=document.getElementById('m'),c=document.getElementById('c');
if(m){if(t.scrollHeight<=t.clientHeight+2){m.remove()}else{m.onclick=function(){var x=t.classList.toggle('x');m.textContent=x?${js(card.labels.more)}:${js(card.labels.less)}}}}
c.onclick=function(){if(W&&W.copyText){W.copyText(${js(card.url)})}else if(navigator.clipboard){navigator.clipboard.writeText(${js(card.url)})}c.textContent=${js(card.labels.copied)};setTimeout(function(){c.textContent=${js(card.labels.copy)}},1600)};
W&&W.ready&&W.ready()})();
</script></body></html>`;
}

/** The widget at the longest section that fits Telegram's size limits, or null. */
function fittedWidget(card: TelegramCard) {
  for (const chars of SECTION_CHARS) {
    const html = widgetHtml(card, chars);
    if (Buffer.byteLength(html) <= MAX_HTML_BYTES && deflateSync(html, { level: 9 }).length <= MAX_ZLIB_BYTES) {
      return html;
    }
  }
  return null;
}

/* ----------------------------- fallback ----------------------------- */

const TONE_DOT: Record<Tone, string> = { neutral: "", info: "🔹", warn: "🔸", danger: "🔺", success: "✅" };

const LONG_SECTION = 320;

export function isPublicHttps(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname !== "localhost" && u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Question → answer pairs, clipped by whole entries so no tag is left open. */
function entriesHtml(entries: { label: string; value: string }[], budget: number) {
  const parts: string[] = [];
  for (const x of entries) {
    const value = clip(x.value, 600);
    budget -= x.label.length + value.length;
    if (budget < 0) {
      parts.push("…");
      break;
    }
    parts.push(`<b>${escapeHtml(x.label)}</b>\n${escapeHtml(value)}`);
  }
  return parts.join("\n\n");
}

/**
 * The fallback message. Every line starts with an emoji or the text itself,
 * so Telegram picks each line's direction from its words and Persian lines
 * stay right-to-left.
 */
function textMessage(card: TelegramCard) {
  const e = escapeHtml;
  const title = isPublicHttps(card.url) ? `<a href="${e(card.url)}">${e(card.title)}</a>` : e(card.title);
  const lines = [`${card.emoji} <b>${e(card.kicker)}</b>`];
  if (card.context.length) lines.push(`🏢 ${card.context.map(e).join(" › ")}`);
  lines.push("", `<b>${title}</b>${card.reference ? `  ·  <code>${e(card.reference)}</code>` : ""}`);
  if (card.chips.length) {
    lines.push("", card.chips.map((c) => [TONE_DOT[c.tone ?? "neutral"], e(c.text)].filter(Boolean).join(" ")).join("   "));
  }
  if (card.facts.length) {
    lines.push("");
    for (const f of card.facts) lines.push(`${f.icon} ${e(f.label)}: <b>${e(f.value)}</b>`);
  }
  if (card.section) {
    const s = card.section;
    const body = s.entries?.length ? entriesHtml(s.entries, 2500) : e(clip(s.text, 2500));
    const long = s.text.length > LONG_SECTION || s.text.split("\n").length > 4;
    lines.push("", `${s.icon} <b>${e(s.label)}</b>`, `<blockquote${long ? " expandable" : ""}>${body}</blockquote>`);
  }
  return lines.join("\n");
}

function caption(card: TelegramCard) {
  const where = card.context.at(-1);
  return `${card.emoji} <b>${escapeHtml(card.kicker)}</b>${where ? ` · ${escapeHtml(where)}` : ""}\n${escapeHtml(clip(card.title, 200))}`;
}

/* ------------------------------- send ------------------------------- */

/* --------------------------- link buttons --------------------------- */

export type Messenger = "telegram" | "bale";
export type LinkButton = { text: string; url: string };
export type InlineButton = { text: string; url: string } | { text: string; web_app: { url: string } };
export type InlineKeyboard = { inline_keyboard: InlineButton[][] };

/**
 * A portal page as the messenger's Mini App opens it: through the login page,
 * which signs in with the launch data (or skips ahead when already signed in)
 * and then goes on to `next`. `miniapp` tells the page which messenger it's in,
 * since Bale, unlike Telegram, leaves no mark in the URL. Null for any link
 * that isn't a portal page on this site.
 */
export function miniAppUrl(url: string, app: Messenger): string | null {
  if (!isPublicHttps(url)) return null;
  const u = new URL(url);
  if (u.origin !== new URL(siteUrl("/")).origin) return null;
  const m = /^\/(fa|en)\/portal(?:\/|$)/.exec(u.pathname);
  if (!m) return null;
  const login = `/${m[1]}/portal/login`;
  const entry = new URL(siteUrl(login));
  entry.searchParams.set("miniapp", app);
  if (u.pathname !== login) entry.searchParams.set("next", u.pathname + u.search + u.hash);
  return entry.href;
}

/**
 * A link button that opens the portal inside the messenger as a Mini App.
 * Mini App buttons only work in private chats (group ids are negative), so
 * groups, and links that leave the portal, keep a plain link.
 */
export function inlineButton(b: LinkButton, app?: Messenger, chatId?: string | null): InlineButton {
  const web = app && chatId && !chatId.startsWith("-") ? miniAppUrl(b.url, app) : null;
  return web ? { text: b.text, web_app: { url: web } } : { text: b.text, url: b.url };
}

const hasWebApp = (k: InlineKeyboard | undefined) => Boolean(k?.inline_keyboard.flat().some((b) => "web_app" in b));

/**
 * Sends with Mini App buttons, and again with plain links if the messenger
 * refuses them (an older client setup, a chat type that doesn't allow them),
 * so an alert never gets lost over its buttons.
 */
export async function sendWithFallback(
  rich: InlineKeyboard | undefined,
  plain: InlineKeyboard | undefined,
  send: (markup: InlineKeyboard | undefined) => Promise<unknown>,
) {
  try {
    await send(rich);
  } catch (err) {
    if (!hasWebApp(rich)) throw err;
    console.warn("[portal] mini app buttons refused, sending links:", err);
    await send(plain);
  }
}

/**
 * The card's link buttons as an inline keyboard (Bale takes the same shape).
 * With `app` and a private `chatId`, portal links open as the Mini App.
 * Telegram refuses the whole message over one bad button URL (e.g. localhost).
 */
export function keyboard(card: TelegramCard, app?: Messenger, chatId?: string | null): InlineKeyboard | undefined {
  const buttons = card.buttons.filter((b) => isPublicHttps(b.url)).map((b) => inlineButton(b, app, chatId));
  if (!buttons.length) return undefined;
  const [first, ...rest] = buttons;
  // The main action gets a full row; the others share the next one.
  return { inline_keyboard: [[first], ...(rest.length ? [rest] : [])] };
}

export async function telegramApi<T = unknown>(method: string, body: Record<string, unknown> = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  return call(method, token, body) as Promise<T>;
}

/** A refused Bot API call, with what Telegram said to do about it. */
export class TelegramError extends Error {
  constructor(
    message: string,
    /** HTTP-style error code: 403 when the bot was removed, 429 when rate limited. */
    public code: number,
    /** Seconds to wait before trying again (429). */
    public retryAfter?: number,
    /** The supergroup a basic group was upgraded to. */
    public migrateTo?: number,
  ) {
    super(message);
  }
}

async function call(method: string, token: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    description?: string;
    error_code?: number;
    parameters?: { retry_after?: number; migrate_to_chat_id?: number };
    result?: unknown;
  } | null;
  if (!json?.ok) {
    throw new TelegramError(
      `${method}: ${json?.description ?? res.status}`,
      json?.error_code ?? res.status,
      json?.parameters?.retry_after,
      json?.parameters?.migrate_to_chat_id,
    );
  }
  return json.result;
}

/** The team's chat for portal-wide alerts, if configured. */
export function teamChatId() {
  return process.env.TELEGRAM_CHAT_ID || null;
}

// Telegram answers INPUT_MEDIA_WIDGET_NOT_ALLOWED while widgets aren't open to
// this bot. After that, go straight to text for a while instead of asking again.
let widgetsBlockedUntil = 0;

/**
 * Sends a card to `chatId`, or to the team chat when it is omitted. Failures
 * are logged, or thrown with `throwErrors` so the caller can act on them.
 */
export async function sendTelegramCard(
  card: TelegramCard,
  chatId: string | null = teamChatId(),
  opts: { throwErrors?: boolean } = {},
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return;
  const reply_markup = keyboard(card, "telegram", chatId);

  // Widgets only work in private chats; group ids are negative.
  const html = Date.now() > widgetsBlockedUntil && !chatId.startsWith("-") ? fittedWidget(card) : null;
  if (html) {
    try {
      await call("sendWidget", token, {
        chat_id: chatId,
        html,
        caption: caption(card),
        parse_mode: "HTML",
        ...(reply_markup ? { reply_markup } : {}),
      });
      return;
    } catch (err) {
      if (String(err).includes("WIDGET_NOT_ALLOWED")) widgetsBlockedUntil = Date.now() + 6 * 60 * 60 * 1000;
      else console.warn("[portal] telegram widget refused, sending text:", err);
    }
  }

  try {
    await sendWithFallback(reply_markup, keyboard(card), (markup) =>
      call("sendMessage", token, {
        chat_id: chatId,
        text: textMessage(card),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(markup ? { reply_markup: markup } : {}),
      }),
    );
  } catch (err) {
    if (opts.throwErrors) throw err;
    console.error("[portal] telegram failed:", err);
  }
}
