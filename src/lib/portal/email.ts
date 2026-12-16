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

/** Where a notification's recipient can switch that kind of email off. */
const manageUrl = (locale: Locale) => siteUrl(`/${locale}/portal/account#email`);

function renderText({ locale, heading, paragraphs, quote, cta, footnote }: EmailContent, manage: boolean) {
  const parts = [heading, ...paragraphs];
  if (quote) parts.push(quote);
  if (cta) parts.push(`${cta.label}:\n${cta.url}`);
  if (footnote) parts.push(footnote);
  parts.push("—", footer(locale));
  if (manage) parts.push(`${strings(locale).manage}:\n${manageUrl(locale)}`);
  return parts.join("\n\n");
}

const LOGO_PATH = "/brand/email/karensa-mark-144.png";

const C = {
  page: "#f5f2ec",
  card: "#ffffff",
  border: "#e7e1d7",
  ink: "#1c1917",
  body: "#44403c",
  muted: "#8a8178",
  soft: "#f5f2ec",
};

function strings(locale: Locale) {
  return locale === "fa"
    ? {
        brand: "استودیو کارنسا",
        tagline: "پنل مشتریان",
        fallback: "اگر دکمه باز نشد، این نشانی را در مرورگر باز کنید:",
        reply: "سؤالی دارید؟ کافی است به همین ایمیل پاسخ دهید.",
        manage: "تنظیم ایمیل‌های اعلان",
        year: new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(new Date()),
      }
    : {
        brand: "Karensa Studio",
        tagline: "Client portal",
        fallback: "If the button doesn't work, paste this link into your browser:",
        reply: "Questions? Just reply to this email.",
        manage: "Email notification settings",
        year: String(new Date().getFullYear()),
      };
}

function render({ locale, heading, paragraphs, quote, cta, footnote }: EmailContent, subject: string, manage: boolean) {
  const rtl = locale === "fa";
  const dir = rtl ? "rtl" : "ltr";
  const align = rtl ? "right" : "left";
  const font = rtl
    ? "Vazirmatn, Tahoma, 'Segoe UI', Arial, sans-serif"
    : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const s = strings(locale);
  const logo = escapeHtml(siteUrl(LOGO_PATH));
  const home = siteUrl(`/${locale}`);
  const site = siteUrl().replace(/^https?:\/\//, "");
  const lineHeight = rtl ? "2" : "1.7";

  // Inbox preview line; the padding keeps the body text from trailing after it.
  const preview = escapeHtml(paragraphs[0] ?? heading);
  const previewPad = "&#8199;&#847;&zwnj;&nbsp;".repeat(60);

  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:${lineHeight};color:${C.body}">${escapeHtml(p)}</p>`,
    )
    .join("");

  const quoteHtml = quote
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px">
        <tr><td dir="${dir}" style="padding:14px 18px;background:${C.soft};border-${rtl ? "right" : "left"}:3px solid ${C.ink};border-radius:8px;font-size:14px;line-height:${lineHeight};color:${C.ink};white-space:pre-wrap;text-align:${align}">${escapeHtml(quote)}</td></tr>
      </table>`
    : "";

  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${align}" style="margin:12px 0 0">
        <tr><td align="center" bgcolor="${C.ink}" style="border-radius:10px;mso-padding-alt:13px 28px">
          <a href="${escapeHtml(cta.url)}" target="_blank" style="display:inline-block;padding:13px 28px;font-family:${font};font-size:15px;font-weight:bold;line-height:1.4;color:#faf8f5;text-decoration:none;border-radius:10px">${escapeHtml(cta.label)}</a>
        </td></tr>
      </table>
      <div style="clear:both;height:0;line-height:0;font-size:0">&nbsp;</div>
      <p style="margin:22px 0 0;font-size:12px;line-height:1.8;color:${C.muted}">${s.fallback}<br>
        <a href="${escapeHtml(cta.url)}" target="_blank" dir="ltr" style="color:${C.ink};text-decoration:underline;word-break:break-all">${escapeHtml(cta.url)}</a>
      </p>`
    : "";

  const foot = footnote
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0">
        <tr><td style="border-top:1px solid ${C.border};padding-top:18px;font-size:12px;line-height:1.8;color:${C.muted};text-align:${align}">${escapeHtml(footnote)}</td></tr>
      </table>`
    : "";

  return `<!doctype html>
<html lang="${locale}" dir="${dir}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
${rtl ? `<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap" rel="stylesheet">` : ""}
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
  body { margin:0 !important; padding:0 !important; width:100% !important; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table, td { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
  @media only screen and (max-width:620px) {
    .k-outer { padding:24px 12px !important; }
    .k-card { padding:28px 22px !important; }
    .k-h1 { font-size:21px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};font-family:${font}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.page};opacity:0">${preview}${previewPad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page}">
<tr><td align="center" class="k-outer" style="padding:40px 16px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="max-width:600px;font-family:${font}">

  <tr><td style="padding:0 4px 24px" align="${align}">
    <a href="${escapeHtml(home)}" target="_blank" style="text-decoration:none">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="${dir}"><tr>
      <td valign="middle" style="width:44px"><img src="${logo}" width="44" height="44" alt="${s.brand}" style="display:block;width:44px;height:44px;border-radius:10px"></td>
      <td valign="middle" style="padding-${rtl ? "right" : "left"}:12px;text-align:${align}">
        <div style="font-size:16px;font-weight:bold;line-height:1.3;color:${C.ink}">${s.brand}</div>
        <div style="font-size:12px;line-height:1.5;color:${C.muted}">${s.tagline}</div>
      </td>
    </tr></table>
    </a>
  </td></tr>

  <tr><td class="k-card" bgcolor="${C.card}" dir="${dir}" style="background:${C.card};border:1px solid ${C.border};border-radius:16px;padding:40px 40px 36px;text-align:${align}">
    <h1 class="k-h1" style="margin:0 0 18px;font-size:23px;font-weight:bold;line-height:1.5;color:${C.ink}">${escapeHtml(heading)}</h1>
    ${body}${quoteHtml}${button}${foot}
  </td></tr>

  <tr><td dir="${dir}" style="padding:28px 8px 0;text-align:${align}">
    <p style="margin:0 0 10px;font-size:13px;line-height:1.8;color:${C.body}">${s.reply}</p>
    <p style="margin:0 0 10px;font-size:11px;line-height:1.8;color:${C.muted}">${escapeHtml(footer(locale))}</p>
    ${manage ? `<p style="margin:0 0 10px;font-size:11px;line-height:1.8;color:${C.muted}"><a href="${escapeHtml(manageUrl(locale))}" target="_blank" style="color:${C.muted};text-decoration:underline">${s.manage}</a></p>` : ""}
    <p style="margin:0;font-size:11px;line-height:1.8;color:${C.muted}">© ${s.year} ${s.brand} · <a href="${escapeHtml(home)}" target="_blank" style="color:${C.muted};text-decoration:underline">${escapeHtml(site)}</a></p>
  </td></tr>

</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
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
  const manage = !opts.transactional;
  const html = render(content, subject, manage);
  const text = renderText(content, manage);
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
