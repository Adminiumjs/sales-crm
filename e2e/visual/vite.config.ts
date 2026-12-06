/**
 * The visual stage's build (`npm run build:visual`): the customer's side as a
 * customer build makes it (`VITE_ADMINIUM_SURFACE_SIDE=customer`), entered
 * through `e2e/visual/stage/index.html` instead of the app's own, into
 * `dist-visual/` (gitignored). See `src/stage/main.tsx`.
 */
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const ROOT = resolve(import.meta.dirname, "../..");

export default defineConfig({
  root: ROOT,
  base: "/stage/",
  define: {
    "import.meta.env.VITE_ADMINIUM_SURFACE_SIDE": JSON.stringify("customer"),
    "import.meta.env.VITE_ADMINIUM_API_BASE_URL": JSON.stringify(""),
    "import.meta.env.VITE_ADMINIUM_PUBLISHABLE_KEY": JSON.stringify(""),
  },
  plugins: [react()],
  build: {
    outDir: resolve(ROOT, "dist-visual"),
    emptyOutDir: true,
    rollupOptions: { input: resolve(ROOT, "e2e/visual/stage/index.html") },
  },
});
