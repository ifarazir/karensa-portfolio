import "server-only";
import { Resend } from "resend";

type Locale = "fa" | "en";

let resend: Resend | null = null;
function client() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  resend ??= new Resend(key);
  return resend;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function siteUrl(path = "") {
  const base = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  return `${base}${path}`;
}

type EmailContent = {
  locale: Locale;
  heading: string;
  /** Plain-text paragraphs; escaped before rendering. */
  paragraphs: string[];
  /** Optional quoted block, e.g. a status note from the team. */
  quote?: string | null;
  cta?: { label: string; url: string };
  footnote?: string;
};

const REPLY_TO = process.env.EMAIL_REPLY_TO ?? "Karensa Studio <info@karensastudio.com>";

/** Address that List-Unsubscribe requests go to; the team handles them by hand. */
const UNSUBSCRIBE_MAILTO = "info@karensastudio.com";

/** Who sent this and why, so the recipient (and spam filters) can place it. */
function footer(locale: Locale) {
  const site = siteUrl().replace(/^https?:\/\//, "");
  return locale === "fa"
    ? `این ایمیل را استودیو کارنسا (${site}) فرستاده، چون در پنل مشتریان ما حساب دارید یا به آن دعوت شده‌اید.`
    : `Sent by Karensa Studio (${site}) because you have, or were invited to, an account on our client portal.`;
}

function renderText({ locale, heading, paragraphs, quote, cta, footnote }: EmailContent) {
  const parts = [heading, ...paragraphs];
  if (quote) parts.push(quote);
  if (cta) parts.push(`${cta.label}:\n${cta.url}`);
  if (footnote) parts.push(footnote);
  parts.push("—", footer(locale));
  return parts.join("\n\n");
}

function render({ locale, heading, paragraphs, quote, cta, footnote }: EmailContent, subject: string) {
  const rtl = locale === "fa";
  const dir = rtl ? "rtl" : "ltr";
  const align = rtl ? "right" : "left";
  const font = rtl
    ? "Tahoma, 'Segoe UI', Arial, sans-serif"
    : "-apple-system, 'Segoe UI', Arial, sans-serif";
  const brand = rtl ? "استودیو کارنسا" : "Karensa Studio";

  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#3d3833">${escapeHtml(p)}</p>`,
    )
    .join("");

  const quoteHtml = quote
    ? `<div style="margin:4px 0 18px;padding:12px 16px;border-${rtl ? "right" : "left"}:3px solid #1c1917;background:#f5f2ec;font-size:14px;line-height:1.8;color:#1c1917;white-space:pre-wrap">${escapeHtml(quote)}</div>`
    : "";

  const button = cta
    ? `<p style="margin:22px 0 8px"><a href="${escapeHtml(cta.url)}" style="display:inline-block;background:#1c1917;color:#faf8f5;text-decoration:none;padding:11px 22px;border-radius:999px;font-size:14px;font-weight:bold">${escapeHtml(cta.label)}</a></p>`
    : "";

  const foot = footnote
    ? `<p style="margin:18px 0 0;font-size:12px;line-height:1.7;color:#8a8178">${escapeHtml(footnote)}</p>`
    : "";

  return `<!doctype html><html lang="${locale}" dir="${dir}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head><body style="margin:0;background:#f5f2ec;font-family:${font}">
<div style="max-width:560px;margin:0 auto;padding:32px 16px" dir="${dir}">
  <p style="margin:0 0 16px;font-size:13px;font-weight:bold;color:#1c1917;text-align:${align}">${brand}</p>
  <div style="background:#ffffff;border:1px solid #e2dcd2;border-radius:12px;padding:28px 24px;text-align:${align}">
    <h1 style="margin:0 0 16px;font-size:19px;line-height:1.5;color:#1c1917">${escapeHtml(heading)}</h1>
    ${body}${quoteHtml}${button}${foot}
  </div>
  <p style="margin:16px 4px 0;font-size:11px;line-height:1.7;color:#8a8178;text-align:${align}">${escapeHtml(footer(locale))}</p>
</div></body></html>`;
}

export async function sendEmail(
  to: string,
  subject: string,
  content: EmailContent,
  /**
   * `transactional`: something the recipient asked for or must act on (an
   * invitation, a password reset). It gets no List-Unsubscribe header.
   */
  opts: { transactional?: boolean } = {},
) {
  const html = render(content, subject);
  const text = renderText(content);
  const headers: Record<string, string> = opts.transactional
    ? {}
    : { "List-Unsubscribe": `<mailto:${UNSUBSCRIBE_MAILTO}?subject=unsubscribe>` };
  const from = process.env.EMAIL_FROM ?? "Karensa Studio <portal@karensastudio.com>";
  const api = client();

  if (!api) {
    console.info(
      `[portal-email] RESEND_API_KEY not set. Would send to ${to}: "${subject}"` +
        (content.cta ? ` → ${content.cta.url}` : ""),
    );
    return;
  }

  try {
    const { error } = await api.emails.send({ from, to, subject, html, text, replyTo: REPLY_TO, headers });
    if (error) console.error("[portal-email] Resend error:", error);
  } catch (err) {
    // Email failures must never break the action that triggered them.
    console.error("[portal-email] send failed:", err);
  }
}
