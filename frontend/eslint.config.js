// @ts-check
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Design-language rules (docs/design-language.rst) expressed as lint rules.
 * They inspect string literals, so they catch class names in className="...",
 * cn(...) and template literals alike.
 */
const ALLOWED_PALETTES =
  "primary|gray|red|green|yellow|blue|white|black|transparent|current|inherit";
const COLOR_UTILITIES =
  "bg|text|border|ring|ring-offset|from|to|via|fill|stroke|divide|outline|accent|decoration|placeholder|caret|shadow";
const OTHER_HUES =
  "slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const noRestrictedClasses = (selector, attr = "value") => [
  {
    selector: `${selector}[${attr}=/(?:^|[\\s:])(?:${COLOR_UTILITIES})-(?!(?:${ALLOWED_PALETTES})\\b)(?:${OTHER_HUES})-\\d/]`,
    message:
      "Colour outside the design palette. Use primary, gray, red, green, yellow or blue (docs/design-language.rst).",
  },
  {
    selector: `${selector}[${attr}=/(?:^|[\\s:])(?:${COLOR_UTILITIES})-\\[(?:#|rgb|hsl|oklch)/]`,
    message: "No hex/rgb/hsl colour literals in classes. Use a theme token.",
  },
  {
    selector: `${selector}[${attr}=/(?:^|[\\s:])text-gray-(?:300|400)\\b/]`,
    message: "text-gray-300/400 fails contrast. Use gray-500 or darker for text.",
  },
];

export default tseslint.config(
  { ignores: ["build/**", ".react-router/**", "coverage/**", "node_modules/**"] },
  { settings: { react: { version: "detect" } } },

  js.configs.recommended,
  ...tseslint.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat["jsx-runtime"],
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,

  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "react/prop-types": "off", // TypeScript covers this
      "no-console": ["warn", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "always"],

      // ---- Design language ----
      "react/forbid-dom-props": [
        "error",
        { forbid: [{ propName: "style", message: "No inline styles. Use Tailwind tokens." }] },
      ],
      "react/forbid-elements": [
        "error",
        {
          forbid: [
            {
              element: "button",
              message: "Use <Button> or <ButtonLink> from ~/components/common.",
            },
          ],
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react-icons",
                "react-icons/*",
                "@heroicons/*",
                "@fortawesome/*",
                "@mui/icons-material",
                "@mui/icons-material/*",
                "@tabler/icons-react",
                "phosphor-react",
              ],
              message: "Icons are Lucide only (lucide-react).",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...noRestrictedClasses("Literal"),
        ...noRestrictedClasses("TemplateElement", "value.raw"),
      ],
    },
  },

  // The shared components are where raw elements and styling live.
  {
    files: ["app/components/common.tsx", "app/components/ui/**"],
    rules: { "react/forbid-elements": "off" },
  },

  // Tests: assert on whatever the UI renders; Vitest globals.
  {
    files: ["**/*.test.{ts,tsx}", "app/test/**"],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } },
    rules: {
      "no-restricted-syntax": "off",
      "react/forbid-elements": "off",
      "@typescript-eslint/no-explicit-any": "off",
    },
  },

  // Config files run in Node.
  {
    files: ["*.config.{js,ts}"],
    languageOptions: { globals: globals.node },
  },

  prettier
);
