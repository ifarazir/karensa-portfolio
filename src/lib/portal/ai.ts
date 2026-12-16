import "server-only";

/**
 * Small writing helpers for portal forms, over any OpenAI-compatible chat API.
 * Defaults to Gemini's OpenAI endpoint with its cheapest Flash-Lite model;
 * AI_BASE_URL can point at a proxy if the server can't reach Google directly.
 */
const BASE_URL = (process.env.AI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
const MODEL = process.env.AI_MODEL || "gemini-3.5-flash-lite";
const TIMEOUT_MS = 30_000;

export class AiError extends Error {
  constructor(public code: "unavailable" | "failed" | "busy") {
    super(code);
  }
}

export function aiEnabled() {
  return !!process.env.AI_API_KEY;
}

// A per-user cap so a stuck button or a script can't run up the bill.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 15;
const recent = new Map<string, number[]>();

export function takeAiSlot(userId: string) {
  const now = Date.now();
  const hits = (recent.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) throw new AiError("busy");
  hits.push(now);
  recent.set(userId, hits);
}

export async function chat(system: string, user: string, maxTokens: number): Promise<string> {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AiError("unavailable");
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    console.error("[ai] request failed", err);
    throw new AiError("failed");
  }
  if (!res.ok) {
    console.error("[ai] HTTP", res.status, (await res.text().catch(() => "")).slice(0, 500));
    throw new AiError(res.status === 429 ? "busy" : "failed");
  }
  const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiError("failed");
  return text;
}

/** Drops a ```lang fence the model sometimes wraps its answer in. */
export function unfence(text: string) {
  const m = text.match(/^```[a-z]*\s*\n([\s\S]*?)\n?```$/i);
  return (m ? m[1] : text).trim();
}
