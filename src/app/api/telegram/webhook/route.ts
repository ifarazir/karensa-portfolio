import type { Locale } from "@/lib/portal/access";
import {
  handleGroupMessage,
  handleMyChatMember,
  isGroupChat,
  type ChatMemberUpdate,
  type GroupMessage,
} from "@/lib/portal/telegram-group";
import { ensureWebhook, handleUpdate, validWebhookSecret } from "@/lib/portal/telegram-link";
import { handleLoginCallback, handleLoginStart, isLoginStart } from "@/lib/portal/telegram-login";

type Update = Parameters<typeof handleUpdate>[0] & {
  callback_query?: Parameters<typeof handleLoginCallback>[0];
  my_chat_member?: ChatMemberUpdate;
};

/** Telegram bot updates (registered by ensureWebhook in lib/portal/telegram-link.ts). */
export async function POST(req: Request) {
  if (!validWebhookSecret(req.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response("Not found", { status: 404 });
  }
  // Keeps the subscription current after a deploy that added update types; at most hourly, not awaited.
  ensureWebhook().catch((err) => console.error("[portal] telegram webhook check failed:", err));
  try {
    const update = (await req.json()) as Update;
    const msg = update.message;
    if (update.callback_query) {
      await handleLoginCallback(update.callback_query);
    } else if (update.my_chat_member) {
      await handleMyChatMember(update.my_chat_member);
    } else if (msg && isGroupChat(msg.chat.type)) {
      await handleGroupMessage(msg as GroupMessage);
    } else if (msg?.text && msg.chat.type === "private" && isLoginStart(msg.text)) {
      const guess: Locale = msg.from?.language_code?.startsWith("en") ? "en" : "fa";
      await handleLoginStart(String(msg.chat.id), msg.text, guess);
    } else {
      await handleUpdate(update);
    }
  } catch (err) {
    // Telegram retries non-2xx answers; a failed reply isn't worth a retry storm.
    console.error("[portal] telegram webhook failed:", err);
  }
  return new Response("ok");
}
