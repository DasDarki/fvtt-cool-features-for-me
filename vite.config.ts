import { defineConfig } from "vite";

export default defineConfig({
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    minify: false,
    lib: {
      entry: "src/module.ts",
      formats: ["es"],
      fileName: "module",
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          const names = (assetInfo as { names?: string[] }).names;
          const name = names?.[0] ?? (assetInfo as { name?: string }).name ?? "";
          if (name.endsWith(".css")) return "style.css";
          return "assets/[name][extname]";
        },
      },
    },
  },
});
