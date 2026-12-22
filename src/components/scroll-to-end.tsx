"use client";
import { useEffect, useRef } from "react";
/** Horizontaal schuifbaar vlak dat op smalle schermen bij het heden begint. */
export function ScrollToEnd({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) ref.current.scrollLeft = ref.current.scrollWidth; }, []);
  return <div ref={ref} className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>{children}</div>;
}
