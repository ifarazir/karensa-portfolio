/**
 * Create (or promote) a portal admin with an email + password.
 *
 *   Local:      pnpm portal:admin <email> <password> "<name>"
 *   Container:  node scripts/create-admin.mjs <email> <password> "<name>"
 *
 * Plain JS with only the `postgres` package so it runs inside the production
 * image. The hash matches better-auth's scrypt format (`salt:key`, hex).
 */
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import postgres from "postgres";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* production: env comes from the host */
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const N = 16384;
  const r = 16;
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 64, { N, r, p: 1, maxmem: 128 * N * r * 2 }, (err, key) =>
      err ? reject(err) : resolve(`${salt}:${key.toString("hex")}`),
    );
  });
}

const [emailArg, password, name] = process.argv.slice(2);
if (!emailArg || !password || password.length < 8) {
  console.error('Usage: node scripts/create-admin.mjs <email> <password (8+ chars)> "<name>"');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();
const sql = postgres(process.env.DATABASE_URL, { max: 1 });

try {
  const hash = await hashPassword(password);
  await sql.begin(async (tx) => {
    const [existing] = await tx`select id from "user" where email = ${email}`;
    let userId = existing?.id;

    if (userId) {
      await tx`
        update "user"
        set role = 'admin', active = true, name = coalesce(${name || null}, name), updated_at = now()
        where id = ${userId}`;
    } else {
      userId = randomUUID();
      await tx`
        insert into "user" (id, email, name, email_verified, role)
        values (${userId}, ${email}, ${name || email.split("@")[0]}, true, 'admin')`;
    }

    const [cred] = await tx`
      select id from account where user_id = ${userId} and provider_id = 'credential'`;
    if (cred) {
      await tx`update account set password = ${hash}, updated_at = now() where id = ${cred.id}`;
    } else {
      await tx`
        insert into account (id, account_id, provider_id, user_id, password)
        values (${randomUUID()}, ${userId}, 'credential', ${userId}, ${hash})`;
    }
  });
  console.log(`Admin ready: ${email}`);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
