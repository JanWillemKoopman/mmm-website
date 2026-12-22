"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
export function Submit({ children, primary, quiet, confirm, disabled }: { children: React.ReactNode; primary?: boolean; quiet?: boolean; confirm?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={`btn ${primary ? "btn-primary" : ""} ${quiet ? "btn-quiet" : ""}`} disabled={pending || disabled} aria-busy={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>{pending ? "Bezig" : children}</button>;
}
export interface FormState { ok?: string; error?: string; secret?: string }
/** Formulier dat het resultaat van een serveractie direct onder de velden toont. */
export function ActionForm({ action, children, className, reset }: { action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; className?: string; reset?: boolean }) {
  const [s, run] = useActionState(action, {}), ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s.ok && reset) ref.current?.reset(); }, [s, reset]);
  return <form ref={ref} action={run} className={className}>{children}
    <div aria-live="polite" className="empty:hidden">{s.error && <p className="rounded-md bg-bad-soft px-3 py-2 text-bad">{s.error}</p>}{s.ok && <p className="rounded-md bg-good-soft px-3 py-2 text-good">{s.ok}</p>}
      {s.secret && <div className="mt-2 rounded-md border border-line-strong p-3"><p className="font-medium">Kopieer deze sleutel nu. Hij wordt hierna niet meer getoond.</p><input readOnly value={s.secret} onFocus={(e) => e.currentTarget.select()} aria-label="Nieuwe sleutel" className="field mt-2 w-full font-mono text-[12px]" /></div>}</div></form>;
}
/** Verstuurt het formulier zodra een filter verandert. */
export function AutoForm({ children, className }: { children: React.ReactNode; className?: string }) { return <form className={className} onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (t.type !== "search") e.currentTarget.requestSubmit(); }}>{children}</form>; }
