import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase-server";
import { login, logout } from "@/lib/actions/auth";
import { Submit } from "@/components/form";
export const metadata = { title: "Inloggen" };
const MSG: Record<string, string> = { gegevens: "E-mailadres of wachtwoord klopt niet.", toegang: "Dit account heeft geen toegang tot Website Intelligence. Vraag een beheerder om toegang.", vaak: "Te veel pogingen. Wacht een paar minuten en probeer het opnieuw." };
export default async function Login({ searchParams }: { searchParams: Promise<{ fout?: string }> }) {
  const { fout } = await searchParams, user = await getUser(); if (user?.role) redirect("/");
  return <main className="grid min-h-dvh place-items-center px-5"><div className="w-full max-w-[340px]">
    <p className="font-semibold">Website Intelligence</p><h1 className="mt-6 text-[22px] font-semibold tracking-tight">Inloggen</h1><p className="mt-1 text-muted">Alleen voor leden van het team.</p>
    {fout && MSG[fout] && <p role="alert" className="mt-4 rounded-md bg-bad-soft px-3 py-2 text-bad">{MSG[fout]}</p>}
    {user ? <form action={logout} className="mt-6"><p className="mb-3 text-muted">Ingelogd als {user.email}.</p><Submit>Met een ander account inloggen</Submit></form> :
      <form action={login} className="mt-6 grid gap-4">
        <label className="grid gap-1.5"><span className="font-medium">E-mailadres</span><input className="field" style={{ height: 38 }} name="email" type="email" autoComplete="username" required /></label>
        <label className="grid gap-1.5"><span className="font-medium">Wachtwoord</span><input className="field" style={{ height: 38 }} name="password" type="password" autoComplete="current-password" required /></label>
        <Submit primary>Inloggen</Submit>
      </form>}
  </div></main>;
}
