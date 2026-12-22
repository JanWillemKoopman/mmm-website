import type { NextConfig } from "next";
const local = process.env.SUPABASE_URL?.startsWith("http://127.0.0.1") ? " http://127.0.0.1:*" : "";
const csp = ["default-src 'self'", `img-src 'self' data: blob: https://*.supabase.co${local}`, "style-src 'self' 'unsafe-inline'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, "font-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; ");
const config: NextConfig = {
  poweredByHeader: false, serverExternalPackages: ["sharp"], agentRules: false,
  headers: async () => [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Strict-Transport-Security", value: "max-age=63072000" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] }],
};
export default config;
