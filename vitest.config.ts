import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({ resolve: { alias: { "@": path.resolve("src") } }, test: { include: [process.env.WI_INTEGRATION ? "tests/integration/**/*.test.ts" : "tests/unit/**/*.test.ts"], testTimeout: 60000, hookTimeout: 60000 } });
