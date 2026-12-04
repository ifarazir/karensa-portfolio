import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "./db";

export async function findOpenInvitation(token: string) {
  if (!token || token.length > 128) return null;
  const [inv] = await db
    .select()
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.token, token),
        isNull(schema.invitation.acceptedAt),
        isNull(schema.invitation.revokedAt),
        gt(schema.invitation.expiresAt, new Date()),
      ),
    );
  return inv ?? null;
}
