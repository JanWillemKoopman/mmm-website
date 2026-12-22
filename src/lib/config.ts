import { z } from "zod";
const Env = z.object({ url: z.url().refine((u) => u.startsWith("https://") || u.startsWith("http://127.0.0.1:"), "https vereist"), key: z.string().min(20) });
/** De publishable key geeft op zichzelf geen toegang. Rechten volgen uit de sessie of uit de sleutel in x-wi-token. */
export function supabaseEnv() {
  const r = Env.safeParse({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY });
  if (!r.success) throw new Error("SUPABASE_URL en SUPABASE_PUBLISHABLE_KEY ontbreken of zijn ongeldig");
  return r.data;
}
export const TZ = "Europe/Amsterdam";
export const BUCKET = "website-monitor";
