import { handleUpdate, validWebhookSecret } from "@/lib/portal/telegram-link";

/** Telegram bot updates (registered by ensureWebhook in lib/portal/telegram-link.ts). */
export async function POST(req: Request) {
  if (!validWebhookSecret(req.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response("Not found", { status: 404 });
  }
  try {
    await handleUpdate(await req.json());
  } catch (err) {
    // Telegram retries non-2xx answers; a failed reply isn't worth a retry storm.
    console.error("[portal] telegram webhook failed:", err);
  }
  return new Response("ok");
}
