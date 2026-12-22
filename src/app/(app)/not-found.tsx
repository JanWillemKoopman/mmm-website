import Link from "next/link";
export default function NotFound() { return <div className="panel p-6"><h2 className="text-[15px] font-semibold">Niet gevonden</h2><p className="mt-1 text-muted">Dit onderdeel bestaat niet of is verwijderd.</p><Link className="btn mt-4" href="/">Naar het overzicht</Link></div>; }
