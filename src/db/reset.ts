/**
 * DESTRUCTIVE development helper: deletes the local SQLite database file and
 * recreates the schema. Never run against production data.
 * Usage: npm run db:reset  (add --seed to load demo data)
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const DB_FILE = process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./careerforge.db";
const dbPath = path.isAbsolute(DB_FILE) ? DB_FILE : path.join(process.cwd(), DB_FILE);

console.log(`DESTRUCTIVE: deleting local database at ${dbPath}`);
for (const suffix of ["", "-journal", "-wal", "-shm"]) {
  const p = `${dbPath}${suffix}`;
  if (fs.existsSync(p)) {
    fs.rmSync(p);
    console.log(`  deleted ${p}`);
  }
}

const sqlite = new Database(dbPath);
sqlite.pragma("foreign_keys = ON");
const db = drizzle(sqlite);
migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
console.log("Schema recreated.");
