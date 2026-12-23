import js from "@eslint/js";
import globals from "globals";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/** Shared flat config. Enforces the spec's type-safety rules and the workspace import boundaries. */
export const base = tseslint.config(
  { ignores: ["**/dist/**", "**/.next/**", "**/node_modules/**", "**/generated/**", "**/migrations/**", "**/next-env.d.ts", "**/.storage/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": "allow-with-description", minimumDescriptionLength: 10 }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports", prefer: "type-imports" }],
      "no-console": ["warn", { allow: ["warn", "error", "log"] }],
      eqeqeq: ["error", "always", { null: "ignore" }],
      // Apps must not reach into each other or into another package's internals.
      "no-restricted-imports": ["error", { patterns: [
        { group: ["**/apps/api/**", "@albayan/api/*"], message: "Frontend code must use the generated API client, never API internals." },
        { group: ["**/apps/web/**", "**/apps/admin/**", "@albayan/web/*", "@albayan/admin/*"], message: "Apps must not import each other." },
        { group: ["@albayan/*/src/*"], message: "Import a package through its public entry point." },
      ] }],
    },
  },
);

export const react = [
  { plugins: { "jsx-a11y": jsxA11y, "react-hooks": reactHooks }, rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      // Our design-system inputs are real form controls; teach the rule about them.
      "jsx-a11y/label-has-associated-control": ["error", { controlComponents: ["Input", "Select", "Textarea", "Checkbox"], depth: 4, assert: "either" }],
    } },
];

export default base;
