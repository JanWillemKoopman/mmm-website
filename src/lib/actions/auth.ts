"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "../supabase-server";
export async function login(f: FormData) {
  const p = z.object({ email: z.email(), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(f)); if (!p.success) redirect("/login?fout=gegevens");
  const db = await getDb(), { error } = await db.auth.signInWithPassword(p.data); if (error) redirect(`/login?fout=${error.status === 429 ? "vaak" : "gegevens"}`);
  const { data } = await db.rpc("wi_role"); redirect(data ? "/" : "/login?fout=toegang");
}
export async function logout() { const db = await getDb(); await db.auth.signOut({ scope: "local" }); redirect("/login"); }
