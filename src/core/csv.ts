/** Puntkomma en BOM zodat Excel met Nederlandse instellingen het bestand goed opent. Formules uit externe tekst worden onschadelijk gemaakt. */
export function toCsv(rows: Record<string, unknown>[], columns: [string, string][]): string {
  const cell = (v: unknown) => {
    if (v == null) return "";
    let s = typeof v === "number" ? String(v).replace(".", ",") : Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [columns.map(([, l]) => cell(l)).join(";"), ...rows.map((r) => columns.map(([k]) => cell(r[k])).join(";"))].join("\r\n");
}
