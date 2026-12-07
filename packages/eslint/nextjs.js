// @ts-check
import { FlatCompat } from "@eslint/eslintrc";
import tseslint from "typescript-eslint";
import base from "./base.js";

const compat = new FlatCompat();

/**
 * Next.js ESLint config — for apps/web.
 * Extends next/core-web-vitals plus our base rules.
 */
const nextjs = tseslint.config(...base, ...compat.extends("next/core-web-vitals"), {
  rules: {
    // Next.js specific relaxations
    "@typescript-eslint/explicit-function-return-type": "off", // Too verbose for React components
  },
});

export default nextjs;
