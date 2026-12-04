import { defineConfig } from "drizzle-kit";

// Local development reads .env.local; in production DATABASE_URL comes from the environment.
try {
  process.loadEnvFile(".env.local");
} catch {
  /* no local env file */
}

export default defineConfig({
  schema: "./src/lib/portal/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
