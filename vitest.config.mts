import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  // This package only guards browser bundles, and throws in plain Node.
  "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
};

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve: { alias },
        // Needs `npm run db:start`. Each file creates and removes its own users.
        test: { name: "db", include: ["tests/db/**/*.test.ts"], testTimeout: 15_000, hookTimeout: 30_000 },
      },
    ],
  },
});
