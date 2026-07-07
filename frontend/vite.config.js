import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @stellar/stellar-sdk expects Node's `Buffer`/`global` in a few places.
// We provide a browser Buffer polyfill (see src/main.jsx) and map `global`.
export default defineConfig({
  plugins: [react()],
  define: {
    global: "globalThis",
  },
  optimizeDeps: {
    esbuildOptions: {
      define: { global: "globalThis" },
    },
  },
});
