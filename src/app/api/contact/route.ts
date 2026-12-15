import { NextResponse } from "next/server";
import {
  checkFormToken,
  clientIp,
  issueFormToken,
  isRateLimited,
  looksLikeGibberish,
} from "@/lib/contact-spam";

type ContactPayload = {
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
  /** Honeypot: hidden from people, so anything in it came from a bot. */
  website?: string;
  token?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function GET() {
  return NextResponse.json(
    { token: issueFormToken() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// Spam gets the same answer as a delivered message, so bots learn nothing.
function dropAsSpam(reason: string, ip: string) {
  console.warn(`[contact] dropped as spam (${reason}) from ${ip}`);
  return NextResponse.json({ ok: true, delivered: true });
}

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: ContactPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const name = body.name?.trim();
  const email = body.email?.trim();
  const phone = body.phone?.trim();
  const subject = body.subject?.trim() || "New project inquiry";
  const message = body.message?.trim();

  if (!name || !email || !message || !EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "invalid_fields" }, { status: 400 });
  }

  if (body.website?.trim()) return dropAsSpam("honeypot", ip);

  const tokenCheck = checkFormToken(body.token);
  if (tokenCheck === "expired") {
    return NextResponse.json({ error: "stale_form" }, { status: 409 });
  }
  if (tokenCheck !== "ok") return dropAsSpam(`token ${tokenCheck}`, ip);

  if (looksLikeGibberish({ name, subject: body.subject?.trim(), message })) {
    return dropAsSpam("gibberish", ip);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  // Without a configured bot we still accept the submission so the UI works in
  // development; set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to actually deliver.
  if (!token || !chatId) {
    console.warn(
      "[contact] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set — message logged but not delivered:",
      { name, email, subject }
    );
    return NextResponse.json({ ok: true, delivered: false });
  }

  const text =
    `<b>📬 New contact form submission</b>\n\n` +
    `<b>Name:</b> ${escapeHtml(name)}\n` +
    `<b>Email:</b> ${escapeHtml(email)}\n` +
    (phone ? `<b>Phone:</b> ${escapeHtml(phone)}\n` : "") +
    `<b>Subject:</b> ${escapeHtml(subject)}\n\n` +
    `<b>Message:</b>\n${escapeHtml(message)}`;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );

    if (!res.ok) {
      const detail = await res.text();
      console.error("[contact] Telegram error:", res.status, detail);
      return NextResponse.json({ error: "send_failed" }, { status: 502 });
    }

    return NextResponse.json({ ok: true, delivered: true });
  } catch (err) {
    console.error("[contact] Unexpected error:", err);
    return NextResponse.json({ error: "send_failed" }, { status: 500 });
  }
}
