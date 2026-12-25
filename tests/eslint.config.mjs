const browser =
  "window document location history navigator localStorage sessionStorage indexedDB console fetch URL Blob Response DOMParser TextDecoder TextEncoder CompressionStream DecompressionStream setTimeout clearTimeout setInterval clearInterval matchMedia performance MutationObserver structuredClone Event KeyboardEvent AbortSignal btoa atob addEventListener caches self process getComputedStyle innerWidth Buffer";
export default [
  { ignores: ["**/node_modules/**", "**/vendor/**", "**/library/**", "**/mobile/**", "**/supabase/**"] },
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: Object.fromEntries(browser.split(" ").map((n) => [n, "readonly"])),
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { caughtErrors: "none" }],
      "no-empty": "error",
      "prefer-const": "error",
      "prefer-template": "error",
      curly: "error",
      eqeqeq: ["error", "smart"],
      "no-import-assign": "error",
      "no-dupe-keys": "error",
    },
  },
];
