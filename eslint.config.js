import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // as キャストを禁止（as const は許可）
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSAsExpression:not([typeAnnotation.typeName.name='const'])",
          message: "Type assertions using 'as' are not allowed. Use valueObjects.ts for branded types.",
        },
      ],
    },
  },
  // valueObjects.ts のみ as キャストを許可
  {
    files: ["**/valueObjects.ts"],
    rules: {
      "no-restricted-syntax": "off",
    },
  },
  // テストファイルでは unsafe 系ルールを緩和
  {
    files: ["**/*.test.ts"],
    rules: {
      "no-restricted-syntax": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
    },
  },
  {
    ignores: ["dist/**", "node_modules/**", "drizzle/**", "eslint.config.js"],
  }
);
