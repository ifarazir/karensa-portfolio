import { getCurrentUser } from "@/lib/portal/access";

const MAX_BODY = 8 * 1024;

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

/**
 * The panel's error page posts here (PortalError), so a crash in someone's
 * browser shows up in the server log. Only for signed-in users.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY) return new Response(null, { status: 413 });
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return new Response(null, { status: 400 });
  }
  console.error("[portal] client error", {
    user: user.id,
    url: clip(body.url, 500),
    name: clip(body.name, 100),
    message: clip(body.message, 1000),
    digest: clip(body.digest, 100),
    stack: clip(body.stack, 4000),
    ua: clip(req.headers.get("user-agent"), 300),
  });
  return new Response(null, { status: 204 });
}
