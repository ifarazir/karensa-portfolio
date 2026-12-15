import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// The form asks GET /api/contact for a token when it mounts and sends it back
// with the message. A real visitor needs a few seconds to type; a bot posting
// straight to the API has no token, and one driving the page is usually faster.
export const MIN_FILL_MS = 3_000;
const MAX_TOKEN_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const secret =
  process.env.CONTACT_FORM_SECRET ||
  process.env.BETTER_AUTH_SECRET ||
  randomBytes(32).toString("hex");

function sign(issuedAt: string): string {
  return createHmac("sha256", secret).update(`contact:${issuedAt}`).digest("base64url");
}

export function issueFormToken(now = Date.now()): string {
  const issuedAt = String(now);
  return `${issuedAt}.${sign(issuedAt)}`;
}

export type TokenCheck = "ok" | "missing" | "invalid" | "too_fast" | "expired";

export function checkFormToken(token: unknown, now = Date.now()): TokenCheck {
  if (typeof token !== "string" || !token) return "missing";
  const [issuedAt, sig] = token.split(".");
  if (!issuedAt || !sig || !/^\d+$/.test(issuedAt)) return "invalid";

  const expected = Buffer.from(sign(issuedAt));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";

  const age = now - Number(issuedAt);
  if (age < MIN_FILL_MS) return "too_fast";
  if (age > MAX_TOKEN_AGE_MS) return "expired";
  return "ok";
}

// Mashed-key strings like "aqQMakVZXjRGCjhq": letters only, no spaces, and
// capitals scattered through the middle. Real names have one or two at most.
function looksRandom(value: string | undefined): boolean {
  if (!value || !/^[A-Za-z]{8,}$/.test(value)) return false;
  const innerCapitals = value.slice(1).replace(/[^A-Z]/g, "").length;
  return innerCapitals >= 3;
}

export function looksLikeGibberish(fields: {
  name?: string;
  subject?: string;
  message?: string;
}): boolean {
  const hits = [fields.name, fields.subject, fields.message].filter(looksRandom).length;
  return hits >= 2;
}

// Per-IP limit, kept in memory: the site runs as one container.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hitsByIp = new Map<string, number[]>();

export function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (hitsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hitsByIp.set(ip, recent);

  if (hitsByIp.size > 5_000) {
    for (const [key, times] of hitsByIp) {
      if (times.every((t) => now - t >= WINDOW_MS)) hitsByIp.delete(key);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}
