import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

/** Start een echte Postgres in het geheugen met de Supabase-rollen en alle migraties. */
export async function createDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    grant usage on schema public, auth, storage to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const as = async (who: { user?: string; token?: string } | null, sql: string, params: unknown[] = []) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.sub',$1,true), set_config('request.headers',$2,true)", [who?.user ?? "", JSON.stringify(who?.token ? { "x-wi-token": who.token } : {})]);
      await tx.exec(`set local role ${who?.user ? "authenticated" : "anon"}`);
      return (await tx.query(sql, params)).rows as Record<string, any>[];
    });
  const addToken = async (role: string) => {
    const t = `wi_${role}_`.padEnd(60, "x");
    await db.query("insert into wi_access_tokens (name, role, token_hash) values ($1,$1,$2)", [role, createHash("sha256").update(t).digest("hex")]);
    return t;
  };
  return { db, as, addToken };
}
