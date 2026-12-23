import { defineConfig } from "eslint/config";
import next from "@next/eslint-plugin-next";
import tsParser from "@typescript-eslint/parser";
import reactHooks from "eslint-plugin-react-hooks";

export default defineConfig({
  files: ["src/**/*.{js,jsx,ts,tsx}"],
  languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
  plugins: { "@next/next": next, "react-hooks": reactHooks },
  rules: {
    ...next.configs.recommended.rules,
    ...reactHooks.configs.flat.recommended.rules,
    // Keep existing ref and effect diagnostics visible during the lint migration.
    "react-hooks/refs": "warn",
    "react-hooks/set-state-in-effect": "warn",
  },
});
