import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
export const metadata: Metadata = { title: { default: "Website Intelligence", template: "%s | Website Intelligence" }, description: "Websitemonitor voor de Nederlandse beddenmarkt", robots: { index: false, follow: false } };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="nl" className={`${GeistSans.variable} ${GeistMono.variable}`}><body>{children}</body></html>;
}
