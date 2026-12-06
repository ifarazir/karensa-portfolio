import { handleUpdate, validWebhookSecret, type BaleUpdate } from "@/lib/portal/bale-link";

/** Bale bot updates (registered by ensureWebhook in lib/portal/bale-link.ts). */
export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  if (!validWebhookSecret((await params).secret)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    await handleUpdate((await req.json()) as BaleUpdate);
  } catch (err) {
    // Non-2xx answers get retried; a failed reply isn't worth a retry storm.
    console.error("[portal] bale webhook failed:", err);
  }
  return new Response("ok");
}
