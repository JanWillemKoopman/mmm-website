import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "./config";

/** Client met de sessie van de gebruiker. Row Level Security bepaalt wat zichtbaar is. */
export const getDb = cache(async () => {
  const jar = await cookies(), { url, key } = supabaseEnv();
  return createServerClient<any>(url, key, { cookies: { getAll: () => jar.getAll(), setAll: (xs) => { try { for (const { name, value, options } of xs) jar.set(name, value, options); } catch { /* in een servercomponent vernieuwt proxy.ts de sessie */ } } } });
});
export const getUser = cache(async () => {
  const db = await getDb(), { data } = await db.auth.getUser(); if (!data.user) return null;
  const { data: role } = await db.rpc("wi_role"); return { id: data.user.id, email: data.user.email ?? "", role: role as "admin" | "viewer" | null };
});
export async function requireUser() { const u = await getUser(); if (!u) redirect("/login"); if (!u.role) redirect("/login?fout=toegang"); return { ...u, role: u.role }; }
export async function requireAdmin() { const u = await requireUser(); if (u.role !== "admin") throw new Error("Alleen een beheerder kan dit wijzigen"); return u; }

type R<T> = { data: T | null; error: { message: string } | null; count?: number | null };
/** Een databasefout wordt zichtbaar als foutpagina en nooit als lege data. */
export async function read<T = any[]>(q: PromiseLike<R<any>>): Promise<T> { const r = await q; if (r.error) throw new Error(`Database: ${r.error.message}`); return (r.data ?? []) as T; }
export async function readCount<T = any[]>(q: PromiseLike<R<any>>): Promise<{ rows: T; count: number }> { const r = await q; if (r.error) throw new Error(`Database: ${r.error.message}`); return { rows: (r.data ?? []) as T, count: r.count ?? 0 }; }
