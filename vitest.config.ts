import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

/** Tests that need what only a browser has (a real `File`, real layout) end in this. */
const IN_BROWSER = "libraries/**/*.browser.test.{ts,tsx}";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  test: {
    restoreMocks: true,
    unstubGlobals: false,
    projects: [
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          // One happy-dom per worker instead of one per file; files stay isolated from each other.
          pool: "vmThreads",
          include: ["libraries/**/*.test.{ts,tsx}"],
          exclude: [IN_BROWSER],
          setupFiles: ["test/setup.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: [IN_BROWSER],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
