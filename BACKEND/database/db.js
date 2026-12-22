import "../config.js";
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL);

export async function connectionDB() {
  const result = await sql`SELECT version()`;
  return result[0];
}
