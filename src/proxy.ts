import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/config";
/** Vernieuwt de sessie en stuurt niet-ingelogde bezoekers naar het inlogscherm. De echte controle zit in de pagina's en in de database. */
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req }); const { url, key } = supabaseEnv();
  const db = createServerClient(url, key, { cookies: { getAll: () => req.cookies.getAll(), setAll: (xs) => { for (const { name, value } of xs) req.cookies.set(name, value); res = NextResponse.next({ request: req }); for (const { name, value, options } of xs) res.cookies.set(name, value, options); } } });
  const { data } = await db.auth.getUser(), login = req.nextUrl.pathname === "/login";
  if (!data.user && !login) { if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ fout: "Niet ingelogd" }, { status: 401 }); return NextResponse.redirect(new URL("/login", req.url)); }
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
