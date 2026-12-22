export function log(level: "info" | "warn" | "error", event: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ t: new Date().toISOString(), level, event, ...data }));
}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
