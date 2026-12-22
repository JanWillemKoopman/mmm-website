import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./config";
/** Client voor geautomatiseerde processen met een beperkte sleutel. */
export function tokenClient(token: string | undefined, name: string) {
  if (!token || token.length < 40) throw new Error(`${name} ontbreekt. Maak een sleutel in het dashboard onder Instellingen, Toegang.`);
  const { url, key } = supabaseEnv();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { "x-wi-token": token } } });
}
export type Db = ReturnType<typeof tokenClient>;
