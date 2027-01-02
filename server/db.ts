import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Use standard PostgreSQL with SSL detection from DATABASE_URL
const databaseUrl = process.env.DATABASE_URL!;
const requiresSSL = databaseUrl.includes('sslmode=require') || databaseUrl.includes('neon.tech');

function createPool(max: number) {
  return postgres(databaseUrl, {
    ssl: requiresSSL ? 'require' : false,
    max,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

// Session-local temporary tables must also be visible to background work in tests.
const temporarySchema = process.env.NODE_ENV === "test" && new URL(databaseUrl).searchParams.get("search_path") === "pg_temp";
const pool = createPool(temporarySchema ? 1 : 10);
// Forms may already hold an application transaction while writing an image.
// Reservations must commit independently before the R2 request starts.
export const imagePool = createPool(4);
const db = drizzle(pool, { schema });

export { pool, db };
