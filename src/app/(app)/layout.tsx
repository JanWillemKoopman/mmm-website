import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { competitors } from "@/lib/filters";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(), comps = await competitors(), last = comps.map((c) => c.last_success_at).filter((x): x is string => !!x).sort().at(-1);
  return <Suspense><Shell comps={comps.filter((c) => c.active).map(({ slug, name }) => ({ slug, name }))} updated={last ? `Laatste meting ${dateTime(last)}` : "Nog geen geslaagde meting"} email={user.email} role={user.role}>{children}</Shell></Suspense>;
}
