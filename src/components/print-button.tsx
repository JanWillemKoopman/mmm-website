"use client";
import { Printer } from "lucide-react";
export function PrintButton() { return <button className="btn no-print" onClick={() => window.print()}><Printer size={14} aria-hidden />Afdrukken of opslaan als pdf</button>; }
