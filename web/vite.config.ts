import { defineConfig } from "vite";

// base relativa: el sitio funciona igual en la raíz de un dominio o en /bjj-sim/ (GitHub Pages).
export default defineConfig({
  base: "./",
  build: { outDir: "dist", target: "es2022" },
});
