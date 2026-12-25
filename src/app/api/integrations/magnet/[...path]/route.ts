import { handleMagnet } from "@/lib/portal/integrations/magnet";

/** MagnetFood's support section; see lib/portal/integrations/magnet.ts. */
async function handle(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    return await handleMagnet(req, (await params).path);
  } catch (err) {
    console.error("[magnet]", req.method, new URL(req.url).pathname, err);
    return Response.json({ error: "generic" }, { status: 500 });
  }
}

export { handle as DELETE, handle as GET, handle as POST, handle as PUT };
