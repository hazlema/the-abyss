// NOTE: import from "vitest/config", not "vite" — the `test` key only exists
// in vitest's config type.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { globals: true, environment: "node" },
});
