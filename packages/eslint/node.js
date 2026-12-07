// @ts-check
import tseslint from "typescript-eslint";
import base from "./base.js";

/**
 * Node.js ESLint config — for apps/api and apps/worker.
 * Relaxes browser-specific restrictions.
 */
const node = tseslint.config(...base, {
  rules: {
    // Allow process.env access
    "no-process-env": "off",
  },
});

export default node;
