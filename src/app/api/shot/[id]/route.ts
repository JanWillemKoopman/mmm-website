import { NextResponse } from "next/server";
import { z } from "zod";
import { BUCKET } from "@/lib/config";
import { getDb, getUser } from "@/lib/supabase-server";
/** Geeft een schermafbeelding vrij via een tijdelijke ondertekende link. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id), user = await getUser(); if (!user?.role) return new NextResponse(null, { status: 401 }); if (!id.success) return new NextResponse(null, { status: 404 });
  const db = await getDb(), { data } = await db.from("wi_screenshots").select("storage_path").eq("id", id.data).maybeSingle(); if (!data) return new NextResponse(null, { status: 404 });
  const s = await db.storage.from(BUCKET).createSignedUrl(data.storage_path, 900); if (s.error) return new NextResponse(null, { status: 502 });
  return NextResponse.redirect(s.data.signedUrl, { status: 302, headers: { "cache-control": "private, max-age=600" } });
}
