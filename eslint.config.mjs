import js from "@eslint/js";
import tseslint from "typescript-eslint";
import nextVitals from "eslint-config-next/core-web-vitals";

const DB_RESTRICTED = [
  {
    group: [
      "**/server/db/*",
      "@/server/db/*",
      "drizzle-orm",
      "drizzle-orm/*",
      "@neondatabase/serverless",
    ],
    message:
      "Route handlers and UI must not touch the database client; go through services/repositories (docs/09 section 2).",
  },
];

export default tseslint.config(
  {
    ignores: [
      "**/.next/**",
      "**/node_modules/**",
      "drizzle/**",
      "**/coverage/**",
      "apps/web/public/sw*.js",
      "**/next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextVitals,
  {
    settings: { next: { rootDir: "apps/web" } },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Routes and pages: no direct DB access (US-013 foundation).
  {
    files: ["apps/web/src/app/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: DB_RESTRICTED }] },
  },
  // Client code never imports server code.
  {
    files: ["apps/web/src/client/**/*.{ts,tsx}", "apps/web/src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/server/*", "**/server/*"],
              message: "Client code must not import server modules.",
            },
          ],
        },
      ],
    },
  },
  // Domain stays pure: no framework, no I/O.
  {
    files: ["packages/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "next",
                "next/*",
                "react",
                "react-dom",
                "node:*",
                "drizzle-orm",
                "drizzle-orm/*",
              ],
              message: "packages/domain must stay pure (no framework or I/O imports).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.mjs", "scripts/**"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
);
