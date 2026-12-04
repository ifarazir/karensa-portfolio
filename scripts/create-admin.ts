/**
 * Create (or promote) a portal admin with an email + password.
 *
 *   pnpm portal:admin <email> <password> "<name>"
 *
 * Reads DATABASE_URL from the environment, or from .env.local when present.
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* production: env comes from the host */
}

async function main() {
  const [emailArg, password, name] = process.argv.slice(2);
  if (!emailArg || !password || password.length < 8) {
    console.error('Usage: pnpm portal:admin <email> <password (8+ chars)> "<name>"');
    process.exit(1);
  }
  const email = emailArg.trim().toLowerCase();

  const { db, schema } = await import("../src/lib/portal/db");
  const hash = await hashPassword(password);

  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, email));
  let userId = existing?.id;

  if (existing) {
    await db
      .update(schema.user)
      .set({ role: "admin", active: true, ...(name ? { name } : {}), updatedAt: new Date() })
      .where(eq(schema.user.id, existing.id));
  } else {
    userId = randomUUID();
    await db.insert(schema.user).values({
      id: userId,
      email,
      name: name || email.split("@")[0],
      emailVerified: true,
      role: "admin",
    });
  }

  const [cred] = await db
    .select()
    .from(schema.account)
    .where(and(eq(schema.account.userId, userId!), eq(schema.account.providerId, "credential")));
  if (cred) {
    await db
      .update(schema.account)
      .set({ password: hash, updatedAt: new Date() })
      .where(eq(schema.account.id, cred.id));
  } else {
    await db.insert(schema.account).values({
      id: randomUUID(),
      accountId: userId!,
      providerId: "credential",
      userId: userId!,
      password: hash,
    });
  }

  console.log(`Admin ready: ${email}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
