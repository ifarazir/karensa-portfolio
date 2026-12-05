import { getCurrentUser } from "@/lib/portal/access";
import { parseSubscription, rotateSubscription } from "@/lib/portal/push";

/** Called by the service worker on pushsubscriptionchange, with the session cookie. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const body = (await req.json().catch(() => null)) as { oldEndpoint?: unknown; subscription?: unknown } | null;
  const sub = parseSubscription(body?.subscription);
  if (!sub || typeof body?.oldEndpoint !== "string") return new Response(null, { status: 400 });
  const ok = await rotateSubscription(user.id, body.oldEndpoint, sub);
  return new Response(null, { status: ok ? 204 : 404 });
}
