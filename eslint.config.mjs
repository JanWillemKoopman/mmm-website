import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [{ ignores: [".next/**", "next-env.d.ts", ".intelligence/**", "test-results/**", "playwright-report/**"] }, ...next, ...ts, {
  // Database-antwoorden zijn bewust los getypeerd op de grens. De database bewaakt vorm en rechten.
  rules: { "@typescript-eslint/no-explicit-any": "off", "@next/next/no-img-element": "off", "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }], "@typescript-eslint/no-unused-expressions": ["error", { allowShortCircuit: true, allowTernary: true }] },
}];
export default config;
