import "server-only";
import { clip, keyboard, sendWithFallback, type TelegramCard, type Tone } from "./telegram";

/**
 * Alerts in Bale (ble.ir). Bale's bot API copies Telegram's, minus widgets and
 * HTML: messages are always read as Bale's own Markdown (*bold*, _italic_,
 * [text](url)). So a card goes out as the same text message Telegram falls
 * back to, written in that Markdown, with the same link buttons, which open the portal as Bale's Mini App.
 */

const MAX_TEXT = 4096;

export function baleConfigured() {
  return Boolean(process.env.BALE_BOT_TOKEN);
}

/** The team's Bale chat for portal-wide alerts, if configured. */
export function baleTeamChatId() {
  return process.env.BALE_CHAT_ID || null;
}

export async function baleApi<T = unknown>(method: string, body: Record<string, unknown> = {}) {
  const token = process.env.BALE_BOT_TOKEN;
  if (!token) throw new Error("BALE_BOT_TOKEN is not set");
  const res = await fetch(`https://tapi.bale.ai/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; description?: string; result?: unknown } | null;
  if (!json?.ok) throw new Error(`bale ${method}: ${json?.description ?? res.status}`);
  return json.result as T;
}

/**
 * User text inside a message. Bale has no escape character, so the marks that
 * would open bold, italic or a code block are swapped for look-alikes. Italic
 * only opens after a space, so snake_case and URLs keep their underscores.
 */
function plain(text: string) {
  return text.replace(/\*/g, "∗").replace(/(^|\s)_/g, "$1ˍ").replace(/```/g, "ʼʼʼ");
}

/** Bold, with the space Bale needs before the opening star. */
const b = (text: string) => `*${plain(text)}*`;

const TONE_DOT: Record<Tone, string> = { neutral: "", info: "🔹", warn: "🔸", danger: "🔺", success: "✅" };

/**
 * Every line starts with an emoji or the text itself, so the app picks each
 * line's direction from its words and Persian lines stay right-to-left.
 */
function textMessage(card: TelegramCard) {
  const lines = [`${card.emoji} ${b(card.kicker)}`];
  if (card.context.length) lines.push(`🏢 ${plain(card.context.join(" › "))}`);
  lines.push("", `${b(card.title)}${card.reference ? `  ·  ${plain(card.reference)}` : ""}`);
  if (card.chips.length) {
    lines.push("", card.chips.map((c) => [TONE_DOT[c.tone ?? "neutral"], plain(c.text)].filter(Boolean).join(" ")).join("   "));
  }
  if (card.facts.length) {
    lines.push("");
    for (const f of card.facts) lines.push(`${f.icon} ${plain(f.label)}: ${b(f.value)}`);
  }
  const head = lines.join("\n");
  if (!card.section) return head;

  const s = card.section;
  const label = `\n\n${s.icon} ${b(s.label)}\n`;
  let budget = MAX_TEXT - head.length - label.length - 10;
  let body: string;
  if (s.entries?.length) {
    const parts: string[] = [];
    for (const x of s.entries) {
      const part = `${b(x.label)}\n${plain(clip(x.value, 600))}`;
      budget -= part.length + 2;
      if (budget < 0) {
        parts.push("…");
        break;
      }
      parts.push(part);
    }
    body = parts.join("\n\n");
  } else {
    body = plain(clip(s.text, Math.max(0, Math.min(budget, 2500))));
  }
  return body ? head + label + body : head;
}

/**
 * Sends a card to `chatId`, or to the team's Bale chat when it is omitted.
 * Failures are logged, or thrown with `throwErrors` so the caller can act on them.
 */
export async function sendBaleCard(
  card: TelegramCard,
  chatId: string | null = baleTeamChatId(),
  opts: { throwErrors?: boolean } = {},
) {
  if (!baleConfigured() || !chatId) return;
  try {
    await sendWithFallback(keyboard(card, "bale", chatId), keyboard(card), (markup) =>
      baleApi("sendMessage", {
        chat_id: chatId,
        text: textMessage(card),
        ...(markup ? { reply_markup: markup } : {}),
      }),
    );
  } catch (err) {
    if (opts.throwErrors) throw err;
    console.error("[portal] bale failed:", err);
  }
}
