import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    emptyOutDir: true,
    target: ["es2022", "chrome105", "safari15"],
    minify: "esbuild",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/mermaid")) return "lazy-mermaid";
          if (id.includes("node_modules/katex")) return "lazy-katex";
          if (id.includes("node_modules/highlight.js")) return "lazy-hljs";
          if (id.includes("node_modules/@codemirror") || id.includes("node_modules/codemirror")) {
            return "lazy-codemirror";
          }
          return undefined;
        },
      },
    },
  },
});
