import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
    globalIgnores([
        "**/dist",
        "coverage",
        "**/.turbo",
        "**/.next",
        "**/next-env.d.ts",
        "**/playwright-report",
        "**/test-results",
        // Local notes folder that git ignores through its own .gitignore.
        ".remember",
    ]),
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            "@typescript-eslint/consistent-type-imports": "error",
            "@typescript-eslint/switch-exhaustiveness-check": "error",
            "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
        },
    },
    {
        files: ["packages/core/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                { patterns: [{ group: ["@closing-line/*"], message: "core builds on nothing else in the repo." }] },
            ],
        },
    },
    {
        files: ["packages/config/**/*.ts", "packages/db/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        { group: ["@closing-line/*", "!@closing-line/core"], message: "Packages build only on core." },
                    ],
                },
            ],
        },
    },
    {
        files: ["apps/**/*.{ts,tsx}"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: [
                                "@closing-line/web",
                                "@closing-line/worker",
                                "@closing-line/backtest",
                                "**/apps/**",
                            ],
                            message: "Apps share code through packages, not through each other.",
                        },
                    ],
                },
            ],
        },
    },
    // Plain JavaScript config files (PostCSS) have no TypeScript project.
    { files: ["**/*.mjs"], extends: [tseslint.configs.disableTypeChecked] },
    {
        files: ["apps/web/**/*.{ts,tsx}"],
        plugins: { "@next/next": nextPlugin },
        // Tells the plugin where the app lives in the monorepo; without it every run warns that pages/ is missing.
        settings: { next: { rootDir: "apps/web/" } },
        rules: { ...nextPlugin.configs.recommended.rules, ...nextPlugin.configs["core-web-vitals"].rules },
    },
);
