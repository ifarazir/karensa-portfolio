import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  portalSql?: ReturnType<typeof postgres>;
};

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // Reuse one pool across hot reloads in development.
  const sql = globalForDb.portalSql ?? postgres(url, { max: 10 });
  if (process.env.NODE_ENV !== "production") globalForDb.portalSql = sql;
  return drizzle(sql, { schema });
}

type Db = ReturnType<typeof createDb>;
let instance: Db | undefined;

// Connect on first use, not at import: `next build` imports these modules and
// DATABASE_URL may only exist at runtime.
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    instance ??= createDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
export { schema };
